// 内容脚本 - 解除网页复制限制的核心逻辑
(function() {
  'use strict';

  let isEnabled = true;

  // 从存储中读取状态
  chrome.storage.local.get(['enabled'], (result) => {
    if (result.enabled !== undefined) {
      isEnabled = result.enabled;
      if (isEnabled) {
        enableCopy();
      }
    }
  });

  // 监听来自后台的消息
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'updateStatus') {
      isEnabled = message.enabled;
      if (isEnabled) {
        enableCopy();
      } else {
        disableCopy();
      }
      sendResponse({ success: true });
    }
    return true;
  });

  // 启用复制功能
  function enableCopy() {
    // 1. 注入CSS样式
    addSelectiveStyle();
    
    // 2. 移除特定网站的限制属性
    removeInlineRestrictions();
    
    // 3. 拦截复制事件（关键！）
    setupCopyInterception();
    
    // 4. 监听DOM变化
    observeDOMChanges();
    
    // 5. 定期关闭弹窗
    startPopupWatcher();
    
    console.log('[自由复制助手] 已启用');
  }

  // 禁用复制功能
  function disableCopy() {
    removeInjectedStyles();
    console.log('[自由复制助手] 已禁用');
  }

  // 拦截复制事件 - 关键功能
  function setupCopyInterception() {
    // 在捕获阶段拦截 copy 事件，在网站之前先完成复制
    document.addEventListener('copy', function(e) {
      if (!isEnabled) return;
      
      // 获取当前选中的文本
      const selection = window.getSelection();
      const selectedText = selection ? selection.toString().trim() : '';
      
      if (selectedText) {
        // 阻止网站的默认处理
        e.preventDefault();
        e.stopPropagation();
        
        // 使用 Clipboard API 设置剪贴板
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(selectedText).then(() => {
            console.log('[自由复制助手] 已复制: ' + selectedText.substring(0, 50) + '...');
          }).catch(() => {
            // 备用方法
            fallbackCopy(selectedText);
          });
        } else {
          fallbackCopy(selectedText);
        }
      }
    }, { capture: true, passive: false });

    // 拦截 cut 事件
    document.addEventListener('cut', function(e) {
      if (!isEnabled) return;
      e.stopPropagation();
    }, { capture: true, passive: false });

    // 禁用 document.oncopy
    document.oncopy = null;
    document.oncut = null;
  }

  // 备用复制方法
  function fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      console.log('[自由复制助手] 复制成功');
    } catch (err) {
      console.log('[自由复制助手] 复制失败');
    }
    document.body.removeChild(textarea);
  }

  // 添加选择性的CSS样式
  function addSelectiveStyle() {
    const styleId = 'free-copy-assistant-style';
    let styleEl = document.getElementById(styleId);
    
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    
    styleEl.textContent = `
      /* 允许文本选择 */
      html, body {
        -webkit-user-select: text !important;
        -moz-user-select: text !important;
        -ms-user-select: text !important;
        user-select: text !important;
      }
      
      /* 覆盖禁止复制的样式 */
      body [style*="user-select: none"],
      body [style*="user-select:none"],
      body [style*="-webkit-user-select: none"],
      body [style*="-webkit-user-select:none"] {
        -webkit-user-select: text !important;
        -moz-user-select: text !important;
        -ms-user-select: text !important;
        user-select: text !important;
      }
      
      /* 禁止复制的类名 */
      .nocopy, .no-copy, .noselect, .no-select, 
      .no-select-all, .unselectable,
      .prevent-copy, .forbid-copy, .disabled-copy,
      .article-content, .post-content, .markdown-body,
      .article-detail, .blog-content, .code-box,
      .content-detail, .article-content-box {
        -webkit-user-select: text !important;
        -moz-user-select: text !important;
        -ms-user-select: text !important;
        user-select: text !important;
      }
      
      /* CSDN 特定 */
      #content_views,
      .blog-content-box,
      .article-content,
      .post-body,
      .markdown-body,
      pre, code,
      .hljs {
        -webkit-user-select: text !important;
        -moz-user-select: text !important;
        -ms-user-select: text !important;
        user-select: text !important;
      }
      
      /* 知乎特定 */
      .RichText, .List-item, .Post-RichText {
        -webkit-user-select: text !important;
        -moz-user-select: text !important;
        -ms-user-select: text !important;
        user-select: text !important;
      }
      
      /* 隐藏 CSDN 的复制弹窗 */
      .csdn-high-light-bottom,
      .CsdnYun-header,
      .template-msg,
      [class*="copy-"],
      [class*="login-"],
      [id*="login"],
      .login-dialog,
      .modal-overlay,
      .popup-login {
        display: none !important;
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }
    `;
  }

  // 移除内联的限制属性
  function removeInlineRestrictions() {
    const restrictedElements = document.querySelectorAll(
      '[oncontextmenu], [onselectstart], [ondragstart], [oncut], [oncopy]'
    );
    
    restrictedElements.forEach(el => {
      const attrs = ['oncontextmenu', 'onselectstart', 'ondragstart', 'oncut', 'oncopy'];
      attrs.forEach(attr => {
        try {
          el.removeAttribute(attr);
        } catch (e) {}
      });
    });
  }

  // 监听DOM变化
  function observeDOMChanges() {
    const observer = new MutationObserver((mutations) => {
      if (!isEnabled) return;
      
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            removeRestrictions(node);
            checkAndClosePopups(node);
          }
        });
      });
    });
    
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    } else {
      document.addEventListener('DOMContentLoaded', function() {
        observer.observe(document.body, { childList: true, subtree: true });
      });
    }
  }

  // 定期检查并关闭弹窗
  function startPopupWatcher() {
    closeAllLoginPopups();
    setInterval(closeAllLoginPopups, 1000);
  }

  // 关闭所有登录弹窗
  function closeAllLoginPopups() {
    if (!isEnabled) return;
    
    const popupSelectors = [
      '.csdn-high-light-bottom',
      '.CsdnYun-header', 
      '.template-msg',
      '.login-dialog',
      '[class*="copy-tip"]',
      '[class*="login-tip"]',
      '[id*="copy-tip"]',
      '.modal',
      '.modal-backdrop',
      '.el-dialog',
      '.dialog',
      '[class*="popup"]',
      '.mask',
      '.login-mark',
      '.baidu_tip',
      '[class*="password"]',
      '[class*="vip"]'
    ];
    
    popupSelectors.forEach(selector => {
      try {
        document.querySelectorAll(selector).forEach(el => {
          const text = el.textContent || '';
          if (text.includes('登录') || text.includes('会员') || 
              text.includes('复制') || text.includes('VIP') ||
              el.style.display !== 'none') {
            el.style.display = 'none';
            el.style.visibility = 'hidden';
            el.remove();
          }
        });
      } catch (e) {}
    });
    
    // 移除遮罩层
    document.querySelectorAll('.mask, .modal-mask, .el-mask, .v-modal').forEach(el => {
      el.style.display = 'none';
    });
  }

  // 检查并关闭新增的弹窗
  function checkAndClosePopups(node) {
    if (!node.querySelector) return;
    
    const text = node.textContent || '';
    if (text.includes('登录') || text.includes('会员') || text.includes('复制')) {
      closeAllLoginPopups();
    }
  }

  // 移除指定元素的限制
  function removeRestrictions(element) {
    if (!element || !element.removeAttribute) return;
    
    const attrs = ['oncontextmenu', 'onselectstart', 'ondragstart', 'oncut', 'oncopy'];
    attrs.forEach(attr => {
      try {
        element.removeAttribute(attr);
      } catch (e) {}
    });
    
    if (element.children && element.children.length < 100) {
      Array.from(element.children).forEach(child => {
        removeRestrictions(child);
      });
    }
  }

  // 移除注入的样式
  function removeInjectedStyles() {
    const styleEl = document.getElementById('free-copy-assistant-style');
    if (styleEl) {
      styleEl.remove();
    }
  }

  // 初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', enableCopy);
  } else {
    enableCopy();
  }

})();
