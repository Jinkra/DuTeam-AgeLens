/**
 * 适老化评测清单：把页面实测指标逐条映射为“检测项 / 实测值 / 结果 / 依据 / 整改建议”，
 * 供导出自查与验收报告使用。结果只有三种：通过、不通过、需人工确认（机器无法判定的不冒充结论）。
 */

const PASS = '通过'
const FAIL = '不通过'
const MANUAL = '需人工确认'

/** @param {object} m analyzeHtml 返回的 metrics */
export function buildChecklist(m) {
  const items = [
    ['perceivable', '正文基准字号', m.fonts.baseFontPx ? `${m.fonts.baseFontPx}px` : '未声明', m.fonts.baseFontPx == null ? MANUAL : m.fonts.baseFontPx >= 16 ? PASS : FAIL, '《网站规范》1.2.3：移动网页至少提供一种 18dp/pt 及以上的大字体；《App 规范》1.1：适老版主要文字不小于 18dp/pt', '将 body 字号设为 18px，行高 1.6 以上'],
    ['perceivable', '小于 14px 的文字', `${m.fonts.smallerThan14} 处${m.fonts.minPx ? `，最小 ${m.fonts.minPx}px` : ''}`, m.fonts.smallerThan14 ? FAIL : PASS, '适老化规范：辅助说明文字也不宜小于 14px', '把说明文字、标签文字放大到 14px 以上'],
    ['perceivable', '文字与背景对比度', m.contrast.lowContrast ? `${m.contrast.lowContrast} 组低于 4.5:1，最低 ${m.contrast.worst[0]?.ratio}:1` : '未发现低于 4.5:1 的组合', m.contrast.lowContrast ? FAIL : PASS, '《App 规范》1.3：对比度至少 4.5:1（18dp/pt 以上文字至少 3:1）', '加深浅灰色文字，或使用更浅的背景色'],
    ['perceivable', '允许用户缩放', m.viewport || '未设置 viewport', m.zoomDisabled ? FAIL : PASS, 'WCAG 2.1 1.4.4：支持文字放大到 200%，不得禁止缩放', '删除 viewport 中的 user-scalable=no 与 maximum-scale=1'],
    ['perceivable', '图片替代文本', `${m.images.total} 张图片，缺少 alt ${m.images.missingAlt} 张`, m.images.missingAlt ? FAIL : PASS, 'WCAG 2.1 1.1.1：有意义的图片应提供替代文本', '为内容图片补充描述性 alt，装饰图使用 alt=""'],
    ['perceivable', '音视频自动播放', `${m.autoplay} 个`, m.autoplay ? FAIL : PASS, 'WCAG 2.1 1.4.2：自动播放的声音应可暂停或关闭', '取消 autoplay，由用户主动点击播放'],
    ['operable', '轮播与滚动内容', m.carousel ? '检测到轮播/滚动组件' : '未检测到', m.carousel ? MANUAL : PASS, 'WCAG 2.1 2.2.2：持续移动的内容应提供暂停', '为轮播提供暂停按钮，或延长切换间隔'],
    ['operable', '自动跳转与刷新', m.metaRefresh ? '存在 meta refresh' : '未发现', m.metaRefresh ? FAIL : PASS, 'WCAG 2.1 2.2.1：时间限制应可关闭或延长', '取消自动跳转，改为由用户点击继续'],
    ['operable', '页面标题', m.title || '缺失', m.title ? PASS : FAIL, 'WCAG 2.1 2.4.2：页面应有描述性标题', '为页面设置能说明当前位置的 <title>'],
    ['understandable', '页面语言声明', m.lang || '未声明', m.lang ? PASS : FAIL, 'WCAG 2.1 3.1.1：页面应声明语言', '为 <html> 添加 lang="zh-CN"'],
    ['understandable', '输入框标签', `${m.forms.inputs} 个输入框，无标签 ${m.forms.unlabeled} 个`, m.forms.unlabeled ? FAIL : PASS, 'WCAG 2.1 3.3.2：输入项应有标签或说明', '为每个输入框添加可见的 <label> 或提示文字'],
    ['assistive', '页面主标题', m.structure.h1 ? `${m.structure.h1} 个 h1` : '缺少 h1', m.structure.h1 ? PASS : FAIL, '《网站规范》2.2.1：界面组件应是层次清晰的关系结构；WCAG 2.1 1.3.1', '为页面主题添加唯一的 h1 标题'],
    ['assistive', '语义化区域', `${m.structure.landmarks} 个`, m.structure.landmarks ? PASS : FAIL, 'WCAG 2.1 1.3.1：使用 main/nav/header 等区域', '用 header、nav、main、footer 划分页面'],
    ['assistive', '按钮与链接名称', `无名称按钮 ${m.structure.emptyButtons} 个，链接 ${m.structure.unnamedLinks} 个`, m.structure.emptyButtons + m.structure.unnamedLinks ? FAIL : PASS, '《网站规范》1.4.1、1.4.2：非文本链接与控件应提供用途说明及语音阅读', '为图标按钮添加 aria-label 或可见文字'],
    ['assistive', '适老化 / 关怀版入口', m.careModeEntry ? `已找到“${m.careModeEntry}”` : '未找到', m.careModeEntry ? PASS : FAIL, '《网站规范》5.3：提供直接进入适老化服务的快捷通道；《App 规范》3.1：首页需具备显著的适老版入口', '在页面顶部提供“关怀版/长辈版”入口，或接入 AgeLens 适老化插件'],
    ['noInducement', '诱导性词语', m.inducement.length ? m.inducement.slice(0, 4).map((item) => `“${item.word}”×${item.count}`).join('、') : '未发现', m.inducement.length ? FAIL : PASS, '《网站规范》2.4.2：无诱导下载、诱导付款等诱导式按键', '删除诱导下载、领红包类按钮与文案'],
    ['noInducement', '弹窗与浮层', m.popupHints ? `${m.popupHints} 处弹窗/浮层结构` : '未发现', m.popupHints ? MANUAL : PASS, '《网站规范》2.4.1 禁止广告插件与广告弹窗；2.5 漂浮窗体应提供长期关闭机制', '确认是否为广告；广告类浮层应移除，必要弹窗提供醒目关闭按钮'],
    ['safety', 'HTTPS 加密传输', m.https === null ? '未知' : m.https ? '已启用' : '未启用', m.https === null ? MANUAL : m.https ? PASS : FAIL, '网络安全通用要求：使用 HTTPS 传输', '部署 HTTPS 证书并将 HTTP 重定向到 HTTPS'],
    ['safety', '默认勾选', `${m.forms.precheckedBoxes} 个`, m.forms.precheckedBoxes ? FAIL : PASS, '《App 规范》5.2：个人信息处理遵循最小必要原则；不得默认勾选同意或开通', '取消协议、授权、付费服务的默认勾选'],
    ['safety', '客服与帮助入口', m.serviceEntry ? '已找到' : '未找到', m.serviceEntry ? PASS : FAIL, '《网站规范》3.1.4：提供告知当前状态与纠错的机制；建议提供客服与人工服务入口', '在页面显著位置提供客服电话与人工服务入口'],
  ]
  const list = items.map(([dimension, name, value, result, basis, fix], index) => ({ no: index + 1, dimension, name, value, result, basis, fix: result === PASS ? '' : fix }))
  return {
    items: list,
    summary: { total: list.length, pass: list.filter((i) => i.result === PASS).length, fail: list.filter((i) => i.result === FAIL).length, manual: list.filter((i) => i.result === MANUAL).length },
  }
}
