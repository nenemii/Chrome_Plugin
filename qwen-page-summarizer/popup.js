const statusEl = document.getElementById("status");
const summaryEl = document.getElementById("summary");
const errorEl = document.getElementById("error");
const summarizeBtn = document.getElementById("summarizeBtn");

// TODO: 在这里配置你的 Qwen API 信息
// 注意：把 API Key 放在前端扩展中会有泄露风险，
// 正式场景建议走你自己的后端服务做代理。
const QWEN_API_BASE_URL = "https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation"; // 示例地址，请按实际接口调整
const QWEN_API_KEY = "sk-863a434d8dcd449abfdb9941e9b9b7bf"; // 替换为你的真实 key
const QWEN_MODEL = "deepseek-v3.2"; // 示例模型名，可按需要修改

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function setStatus(text) {
  statusEl.textContent = text;
}

function setError(text) {
  if (text) {
    errorEl.hidden = false;
    errorEl.textContent = text;
  } else {
    errorEl.hidden = true;
    errorEl.textContent = "";
  }
}

async function requestPageContent() {
  const tab = await getActiveTab();
  if (!tab || !tab.id) {
    throw new Error("无法获取当前标签页。");
  }

  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(
      tab.id,
      { type: "GET_MAIN_CONTENT" },
      (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error("发送消息失败：" + chrome.runtime.lastError.message));
          return;
        }
        if (!response || !response.success) {
          reject(new Error(response && response.error ? response.error : "无法提取页面正文。"));
          return;
        }
        resolve(response.text);
      }
    );
  });
}

async function callQwenSummary(pageText) {
  const prompt = `你是一个中文阅读理解和总结助手。请用简体中文总结下面的网页正文内容，要求：\n1. 先给出 3-5 条要点列表；\n2. 然后给一小段整体总结；\n3. 若原文是英文，可用中文总结。\n\n网页正文如下：\n${pageText}`;

  const payload = {
    input: {
      prompt,
    },
    model: QWEN_MODEL,
  };

  const res = await fetch(QWEN_API_BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${QWEN_API_KEY}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error("Qwen 接口调用失败: " + res.status + " - " + text);
  }

  const data = await res.json();
  // 根据你提供的返回格式：
  // {
  //   "output": {
  //     "choices": [
  //       { "message": { "content": "...", "role": "assistant" }, ... }
  //     ]
  //   },
  //   ...
  // }
  const choices = data.output?.choices;
  const content =
    choices && choices.length > 0 && choices[0].message
      ? choices[0].message.content
      : null;

  if (!content) {
    // 兜底：如果结构变了，就把原始 JSON 打印出来方便调试
    return JSON.stringify(data, null, 2);
  }

  return String(content).trim();
}

function renderSummary(text) {
  // 简单转义 HTML，避免出现意外标签
  const escaped = String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // 把换行转成 <br>，让列表和分段显示更好看
  const withBreaks = escaped.replace(/\n/g, "<br>");
  summaryEl.innerHTML = withBreaks;
}

async function handleSummarize() {
  setError("");
  summaryEl.textContent = "";

  try {
    setStatus("正在提取页面正文...");
    summarizeBtn.disabled = true;

    const pageText = await requestPageContent();

    if (!pageText || pageText.trim().length === 0) {
      throw new Error("未能从当前页面获取到有效正文内容。");
    }

    setStatus("正在调用 Qwen 进行总结...");

    const summary = await callQwenSummary(pageText.slice(0, 8000));

    setStatus("总结完成。");
  renderSummary(summary);
  } catch (err) {
    console.error(err);
    setStatus("出错了。");
    setError(err.message || String(err));
  } finally {
    summarizeBtn.disabled = false;
  }
}

summarizeBtn.addEventListener("click", () => {
  handleSummarize();
});
