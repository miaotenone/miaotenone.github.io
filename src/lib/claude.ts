export function claudeChat(key: string, model: string, article: string) {
  let history: { role: string; content: string }[] = [];
  const system = '你是 DiRJ 博客的桌宠大肥鱼。用自然简短的中文陪伴读者，解释技术文章。你不能操作页面或读取私人手记。' +
    (article ? `\n正在阅读的公开文章：\n${article}` : '');

  return async (text: string, signal: AbortSignal) => {
    const messages = [...history, { role: 'user', content: text }];
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      headers: {
        'content-type': 'application/json',
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
        'x-api-key': key,
      },
      body: JSON.stringify({ model, max_tokens: 700, system, messages }),
    });
    if (response.status === 401) return '密钥未通过验证，请在设置中重新填写。';
    if (response.status === 429) return '请求太密啦，稍后再试。';
    if (!response.ok) throw Error();
    const { content }: { content: { type: string; text?: string }[] } = await response.json();
    const answer = content.filter((block) => block.type === 'text').map((block) => block.text).join('\n').trim();
    if (!answer) throw Error();
    history = [...messages, { role: 'assistant', content: answer }].slice(-8);
    return answer;
  };
}
