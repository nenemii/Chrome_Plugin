function getMainContent() {
  // 优先使用 <article> 或 <main>
  let container = document.querySelector("article, main");

  if (!container) {
    // 尝试根据常见内容区选择器获取
    container = document.querySelector(".article, .post, .content, #content, #main");
  }

  // 如果还是没找到，就退化为所有段落拼接
  if (!container) {
    const paragraphs = Array.from(document.querySelectorAll("p"));
    const text = paragraphs
      .map((p) => p.innerText.trim())
      .filter(Boolean)
      .join("\n\n");
    return text;
  }

  // 删除脚本和样式等不相关节点
  container.querySelectorAll("script, style, noscript").forEach((el) => el.remove());

  const text = container.innerText || container.textContent || "";
  return text.trim();
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === "GET_MAIN_CONTENT") {
    try {
      const text = getMainContent();
      if (!text) {
        sendResponse({ success: false, error: "未找到正文内容。" });
      } else {
        sendResponse({ success: true, text });
      }
    } catch (err) {
      console.error("提取正文出错", err);
      sendResponse({ success: false, error: err.message || String(err) });
    }
    return true; // 表示会异步调用 sendResponse
  }
});
