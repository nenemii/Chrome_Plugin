// 目前主要逻辑都在 popup 和 content script 中。
// 如果后续需要做长任务、定时任务或 contextMenus 等，可以扩展这里。

chrome.runtime.onInstalled.addListener(() => {
  console.log("Qwen 页面总结助手 已安装");
});
