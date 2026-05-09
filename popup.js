// 弹出窗口脚本
document.addEventListener('DOMContentLoaded', () => {
  const toggleSwitch = document.getElementById('toggleSwitch');
  const statusIndicator = document.getElementById('statusIndicator');
  const statusText = document.getElementById('statusText');
  const refreshBtn = document.getElementById('refreshBtn');
  
  let isEnabled = true;

  // 从存储中读取状态
  chrome.storage.local.get(['enabled'], (result) => {
    if (result.enabled !== undefined) {
      isEnabled = result.enabled;
      updateUI();
    } else {
      // 默认启用
      isEnabled = true;
      chrome.storage.local.set({ enabled: true });
      updateUI();
    }
  });

  // 更新UI
  function updateUI() {
    if (isEnabled) {
      toggleSwitch.classList.add('active');
      toggleSwitch.setAttribute('aria-checked', 'true');
      statusIndicator.classList.add('active');
      statusIndicator.classList.remove('inactive');
      statusText.textContent = '复制功能已启用';
    } else {
      toggleSwitch.classList.remove('active');
      toggleSwitch.setAttribute('aria-checked', 'false');
      statusIndicator.classList.remove('active');
      statusIndicator.classList.add('inactive');
      statusText.textContent = '复制功能已禁用';
    }
  }

  // 切换状态
  function toggleState() {
    isEnabled = !isEnabled;
    updateUI();
    
    // 保存状态
    chrome.storage.local.set({ enabled: isEnabled });
    
    // 通知后台脚本
    chrome.runtime.sendMessage({
      action: 'toggle',
      enabled: isEnabled
    }, (response) => {
      if (response && response.success) {
        console.log('状态切换成功:', isEnabled ? '启用' : '禁用');
      }
    });
  }

  // 点击切换
  toggleSwitch.addEventListener('click', toggleState);
  
  // 键盘支持
  toggleSwitch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleState();
    }
  });

  // 刷新按钮
  refreshBtn.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.reload(tabs[0].id);
        // 关闭popup
        window.close();
      }
    });
  });

  // 添加动画效果
  toggleSwitch.addEventListener('mouseover', () => {
    toggleSwitch.style.transform = 'scale(1.05)';
  });
  
  toggleSwitch.addEventListener('mouseout', () => {
    toggleSwitch.style.transform = 'scale(1)';
  });
});
