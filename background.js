// 后台脚本 - 管理插件状态
let isEnabled = true;

// 从存储中读取状态
chrome.storage.local.get(['enabled'], (result) => {
  if (result.enabled !== undefined) {
    isEnabled = result.enabled;
  }
});

// 监听来自popup的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getStatus') {
    sendResponse({ enabled: isEnabled });
  } else if (message.action === 'toggle') {
    isEnabled = message.enabled;
    chrome.storage.local.set({ enabled: isEnabled });
    // 通知所有标签页更新状态
    chrome.tabs.query({}, (tabs) => {
      tabs.forEach(tab => {
        if (tab.id) {
          chrome.tabs.sendMessage(tab.id, { action: 'updateStatus', enabled: isEnabled });
        }
      });
    });
    sendResponse({ success: true });
  }
  return true;
});
