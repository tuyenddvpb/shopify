// Bấm icon extension -> mở side panel (giữ nguyên khi chuyển tab sang AliExpress).
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
