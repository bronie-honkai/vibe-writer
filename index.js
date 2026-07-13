// index.js - Vibe Writer v2.0.2 (Architecture Refactor + ST Preset Integration)

const extensionName = "vibe-writer";
let selectedRange = null;
let selectedText = "";
let targetMesId = null;
let generatedTextCache = "";
let isGenerating = false;

// 设备类型判定：触摸优先，宽度兜底
const isMobileDevice = () => {
    const hasTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    return hasTouch && window.innerWidth < 768;
};

// 选区防抖计时器（移动端长按拖动手柄期间防止按钮位置抖动）
let vibeSelectionDebounce = null;

// 正则解析辅助函数：支持 /pattern/flags 格式字符串
const parseRegexString = (regexStr) => {
    try {
        const match = regexStr.match(/^\/(.+)\/([a-z]*)$/i);
        if (match) return new RegExp(match[1], match[2]);
        return new RegExp(regexStr, 'g');
    } catch (e) {
        console.error('[Vibe Writer] Regex parsing error:', e);
        return null;
    }
};

// ================= UI 初始化 =================

// 辅助函数：生成模态框高级设置项紧凑 HTML
const getMoreSettingsHtml = (suffix) => {
    return `
    <div class="vibe-writer-settings-compact" style="display:flex;flex-direction:column;gap:10px;font-size:0.9em;text-align:left;color:var(--smart-theme-body-color);">
        <!-- 全局配置导入/导出 -->
        <div class="setting_item">
            <div class="settings_label" style="font-weight:bold;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
                <i class="fa-solid fa-sliders"></i> 全局配置
            </div>
            <div style="display:flex; gap:6px; width:100%;">
                <div id="vibe_config_import${suffix}" class="menu_button" style="flex:1; display:flex; justify-content:center; align-items:center; gap:5px; white-space:nowrap; padding: 4px 0; font-size:0.85em; border:1px solid var(--smart-theme-border-color); border-radius:4px; cursor:pointer; background:rgba(255,255,255,0.05);">
                    <i class="fa-solid fa-file-import"></i> 导入配置
                </div>
                <div id="vibe_config_export${suffix}" class="menu_button" style="flex:1; display:flex; justify-content:center; align-items:center; gap:5px; white-space:nowrap; padding: 4px 0; font-size:0.85em; border:1px solid var(--smart-theme-border-color); border-radius:4px; cursor:pointer; background:rgba(255,255,255,0.05);">
                    <i class="fa-solid fa-file-export"></i> 导出配置
                </div>
            </div>
        </div>

        <!-- 预设管理 -->
        <div class="setting_item">
            <div class="settings_label" style="font-weight:bold;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
                <i class="fa-solid fa-gears"></i> 预设管理
            </div>
            <label class="checkbox_label" style="display:flex;align-items:center;gap:6px;margin-bottom:4px;cursor:pointer;">
                <input type="checkbox" id="vibe_use_st_preset${suffix}">
                <span>启用酒馆预设进行改写</span>
            </label>
            <div style="display:flex; gap:5px; align-items:center;">
                <select id="vibe_st_preset_select${suffix}" class="text_pole" style="flex:1;padding:4px;border-radius:4px;background:rgba(0,0,0,0.2);color:var(--smart-theme-body-color);border:1px solid var(--smart-theme-border-color);" disabled>
                    <option value="">-- 请选择预设 --</option>
                </select>
                <div id="vibe_refresh_presets${suffix}" class="menu_button menu_button_icon" title="刷新预设列表" style="padding:4px 8px;border:1px solid var(--smart-theme-border-color);border-radius:4px;cursor:pointer;background:rgba(255,255,255,0.05);">
                    <i class="fa-solid fa-arrows-rotate"></i>
                </div>
            </div>
        </div>

        <!-- 系统提示词 -->
        <div class="setting_item" id="vibe_sysprompt_section${suffix}">
            <div class="settings_label" style="font-weight:bold;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
                <i class="fa-solid fa-scroll"></i> 系统提示词
            </div>
            <textarea id="vibe_system_prompt${suffix}" class="text_pole textarea_compact" rows="3" style="width:100%;padding:4px;border-radius:4px;background:rgba(0,0,0,0.2);color:var(--smart-theme-body-color);border:1px solid var(--smart-theme-border-color);box-sizing:border-box;resize:vertical;"></textarea>
        </div>

        <!-- 输出正则过滤 -->
        <div class="setting_item">
            <div class="settings_label" style="font-weight:bold;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
                <i class="fa-solid fa-filter"></i> 输出正则过滤
            </div>
            <div id="vibe_regex_list_container${suffix}"></div>
            <div id="vibe_add_regex_btn${suffix}" class="menu_button" style="margin-top:4px; display:flex; justify-content:center; align-items:center; gap:5px; white-space:nowrap; padding: 4px 0; width:100%; border:1px solid var(--smart-theme-border-color); border-radius:4px; cursor:pointer; font-size:0.85em; background:rgba(255,255,255,0.05);"><i class="fa-solid fa-plus"></i> 新建正则过滤</div>
        </div>

        <!-- 模型管理 -->
        <div class="setting_item" id="vibe_model_management_section${suffix}">
            <div class="settings_label" style="font-weight:bold;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
                <i class="fa-solid fa-microchip"></i> 模型管理
            </div>

            <!-- 模式切换开关 -->
            <label class="checkbox_label" style="display:flex;align-items:center;gap:6px;margin-bottom:6px;cursor:pointer;">
                <input type="checkbox" id="vibe_sync_with_st_model${suffix}" checked>
                <span>跟随酒馆主 API 模型</span>
            </label>

            <!-- Sync 模式 -->
            <div id="vibe_sync_model_section${suffix}">
                <div style="display:flex; gap:5px; align-items:center;">
                    <select id="vibe_st_model_select${suffix}" class="text_pole" style="flex:1;padding:4px;border-radius:4px;background:rgba(0,0,0,0.2);color:var(--smart-theme-body-color);border:1px solid var(--smart-theme-border-color);">
                        <option value="">—— 点击刷新加载模型列表 ——</option>
                    </select>
                    <div id="vibe_refresh_models${suffix}" class="menu_button menu_button_icon" title="刷新模型列表" style="padding:4px 8px;border:1px solid var(--smart-theme-border-color);border-radius:4px;cursor:pointer;flex-shrink:0;background:rgba(255,255,255,0.05);">
                        <i class="fa-solid fa-arrows-rotate"></i>
                    </div>
                </div>
            </div>

            <!-- Custom 模式 -->
            <div id="vibe_custom_api_section${suffix}" style="display:none; margin-top:6px;">
                <div style="display:flex;flex-direction:column;gap:6px;padding:6px;border:1px solid rgba(255,200,100,0.3);border-radius:6px;background:rgba(255,180,50,0.05);">
                    <div>
                        <label style="font-size:0.8em;opacity:0.8;margin-bottom:2px;display:block;">选择自定义配置</label>
                        <select id="vibe_custom_config_select${suffix}" class="text_pole" style="width:100%;padding:2px;border-radius:4px;background:rgba(0,0,0,0.2);color:var(--smart-theme-body-color);border:1px solid var(--smart-theme-border-color);">
                            <option value="new">—— 新建自定义配置 ——</option>
                        </select>
                    </div>
                    <div>
                        <label style="font-size:0.8em;opacity:0.8;margin-bottom:2px;display:block;">配置别名</label>
                        <input type="text" id="vibe_custom_config_name${suffix}" class="text_pole" placeholder="例如：Gemini中转站" style="width:100%;padding:2px;border-radius:4px;background:rgba(0,0,0,0.2);color:var(--smart-theme-body-color);border:1px solid var(--smart-theme-border-color);box-sizing:border-box;">
                    </div>
                    <div>
                        <label style="font-size:0.8em;opacity:0.8;margin-bottom:2px;display:block;">API 地址</label>
                        <input type="text" id="vibe_custom_api_url${suffix}" class="text_pole" placeholder="https://api.openai.com/v1" style="width:100%;padding:2px;border-radius:4px;background:rgba(0,0,0,0.2);color:var(--smart-theme-body-color);border:1px solid var(--smart-theme-border-color);box-sizing:border-box;">
                    </div>
                    <div>
                        <label style="font-size:0.8em;opacity:0.8;margin-bottom:2px;display:block;">API Key</label>
                        <input type="password" id="vibe_custom_api_key${suffix}" class="text_pole" placeholder="sk-..." style="width:100%;padding:2px;border-radius:4px;background:rgba(0,0,0,0.2);color:var(--smart-theme-body-color);border:1px solid var(--smart-theme-border-color);box-sizing:border-box;">
                    </div>
                    <div>
                        <label style="font-size:0.8em;opacity:0.8;margin-bottom:2px;display:block;">模型名称</label>
                        <input type="text" id="vibe_custom_model_name${suffix}" class="text_pole" placeholder="gpt-4o" style="width:100%;padding:2px;border-radius:4px;background:rgba(0,0,0,0.2);color:var(--smart-theme-body-color);border:1px solid var(--smart-theme-border-color);box-sizing:border-box;">
                    </div>
                    <div style="display:flex; gap:6px; margin-top:4px; width:100%;">
                        <div id="vibe_save_custom_api${suffix}" class="menu_button" style="flex:1; display:flex; justify-content:center; align-items:center; gap:4px; padding:4px 0; border:1px solid var(--smart-theme-border-color); border-radius:4px; cursor:pointer; background:rgba(255,255,255,0.05);">
                            <i class="fa-solid fa-floppy-disk"></i> 保存配置
                        </div>
                        <div id="vibe_delete_custom_api${suffix}" class="menu_button" style="flex:1; display:flex; justify-content:center; align-items:center; gap:4px; padding:4px 0; border:1px solid rgba(255, 50, 50, 0.4); border-radius:4px; cursor:pointer; background-color: rgba(255, 50, 50, 0.1); color: #ff5555;">
                            <i class="fa-solid fa-trash"></i> 删除配置
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- 二次确认 -->
        <div class="setting_item">
            <div class="settings_label" style="font-weight:bold;margin-bottom:4px;display:flex;align-items:center;gap:6px;">
                <i class="fa-solid fa-shield-halved"></i> 操作保护
            </div>
            <label class="checkbox_label" style="display:flex;align-items:center;gap:6px;cursor:pointer;">
                <input type="checkbox" id="vibe_confirm_before_apply${suffix}">
                <span>开启二次确认（防止手滑误触"应用"）</span>
            </label>
        </div>
    </div>
    `;
};

// 在 DOM 渲染的 text 里根据 Selection Range 精确找物理 offset
const getSelectionOffsets = (mesBlockElement, range) => {
    let startOffset = 0;
    const findOffsets = (node) => {
        if (node === range.startContainer) {
            startOffset += range.startOffset;
            return true;
        }
        if (node.nodeType === Node.TEXT_NODE) {
            startOffset += node.textContent.length;
        } else {
            for (let i = 0; i < node.childNodes.length; i++) {
                if (findOffsets(node.childNodes[i])) return true;
            }
        }
        return false;
    };
    findOffsets(mesBlockElement);
    return { start: startOffset, end: startOffset + range.toString().length };
};

// 更新当前模态框选区相关 UI 状态
const updateSelectionUI = () => {
    const isMobile = $("#vibe-modal-mobile").hasClass("active");
    const activeModal = isMobile ? $("#vibe-modal-mobile") : $("#vibe-modal");
    const pickActive = (baseId) => {
        let $el = activeModal.find('#' + baseId);
        if ($el.length) return $el;
        return activeModal.find('#' + baseId + '-mobile');
    };

    const cnt = selectedText.length;
    pickActive('vibe-selected-count').text(cnt);
    const displayOriginal = selectedText.length > 100 ? selectedText.substring(0, 100) + "..." : selectedText;
    pickActive('vibe-preview-text').text(`"${displayOriginal}"`);

    const autoMin = Math.max(1, Math.floor(cnt * 0.9));
    const autoMax = Math.max(1, Math.ceil(cnt * 1.1));

    const $outMin = pickActive('vibe-out-min');
    const $outMax = pickActive('vibe-out-max');
    const curMin = parseInt($outMin.val(), 10);
    const curMax = parseInt($outMax.val(), 10);

    const prevAutoMin = activeModal.data('vibe-prev-automin') || 0;
    const prevAutoMax = activeModal.data('vibe-prev-automax') || 0;

    if (cnt > 0 && ((!curMin && !curMax) || (curMin === prevAutoMin && curMax === prevAutoMax))) {
        $outMin.val(autoMin);
        $outMax.val(autoMax);
        activeModal.data('vibe-prev-automin', autoMin);
        activeModal.data('vibe-prev-automax', autoMax);
    }

    pickActive('vibe-output-count').text(0);
    pickActive('vibe-gen-btn').prop('disabled', cnt === 0);
};

// 选区边界调整逻辑
const adjustBoundary = (side, delta) => {
    const activeModal = $("#vibe-modal-mobile").hasClass("active") ? $("#vibe-modal-mobile") : $("#vibe-modal");
    const data = activeModal.data("vibe-selection-data");
    if (!data || !data.fullText) return;

    // ── 优先使用锁定的原始 Markdown 物理区间 ──
    if (data.rawStart !== null && data.rawStart !== undefined &&
        data.rawEnd   !== null && data.rawEnd   !== undefined &&
        data.origMsgText) {

        const raw = data.origMsgText;
        const MD_SYMBOLS = /^[*_~`]+/;
        let RS = data.rawStart;
        let RE = data.rawEnd;
        let S  = data.start;
        let E  = data.end;
        const rawLen  = raw.length;
        const fullLen = data.fullText.length;

        if (side === 'left') {
            if (delta < 0) {
                // 左边界向左扩展：先跳 1 步，再跳过连续 markdown 符号
                let newRS = Math.max(0, RS - 1);
                const skipped = MD_SYMBOLS.exec(raw.slice(0, newRS).split('').reverse().join(''));
                if (skipped) newRS = Math.max(0, newRS - skipped[0].length);
                const moved = RS - newRS;
                RS = newRS;
                S  = Math.max(0, S - moved);
            } else {
                // 左边界向右收缩
                let newRS = Math.min(RE - 1, RS + 1);
                const skipped = MD_SYMBOLS.exec(raw.slice(newRS));
                if (skipped) newRS = Math.min(RE - 1, newRS + skipped[0].length);
                const moved = newRS - RS;
                RS = newRS;
                S  = Math.min(E - 1, S + moved);
            }
        } else if (side === 'right') {
            if (delta < 0) {
                // 右边界向左收缩
                let newRE = Math.max(RS + 1, RE - 1);
                const tail = raw.slice(newRE);
                const skipped = MD_SYMBOLS.exec(tail.split('').reverse().join(''));
                if (skipped) newRE = Math.max(RS + 1, newRE - skipped[0].length);
                const moved = RE - newRE;
                RE = newRE;
                E  = Math.max(S + 1, E - moved);
            } else {
                // 右边界向右扩展
                let newRE = Math.min(rawLen, RE + 1);
                const skipped = MD_SYMBOLS.exec(raw.slice(newRE));
                if (skipped) newRE = Math.min(rawLen, newRE + skipped[0].length);
                const moved = newRE - RE;
                RE = newRE;
                E  = Math.min(fullLen, E + moved);
            }
        }

        data.rawStart = RS;
        data.rawEnd   = RE;
        data.start    = S;
        data.end      = E;
        $("#vibe-modal, #vibe-modal-mobile").data("vibe-selection-data", data);

        // 从原始 Markdown 截取后浅层剥离符号，用作展示文字
        selectedText = normalize(raw.substring(RS, RE));
        updateSelectionUI();
        return;
    }

    // ── 兜底：rawStart/rawEnd 不可用时沿用旧的 fullText substring 逻辑 ──
    let S = data.start;
    let E = data.end;
    const len = data.fullText.length;

    if (side === 'left') {
        if (delta < 0) {
            S = Math.max(0, S - 1);
        } else {
            S = Math.min(E - 1, S + 1);
        }
    } else if (side === 'right') {
        if (delta < 0) {
            E = Math.max(S + 1, E - 1);
        } else {
            E = Math.min(len, E + 1);
        }
    }

    data.start = S;
    data.end = E;
    $("#vibe-modal, #vibe-modal-mobile").data("vibe-selection-data", data);

    selectedText = data.fullText.substring(S, E);
    updateSelectionUI();
};

// ================= UI 初始化 =================

const initVibeUI = () => {
    // 移除旧DOM，支持热重载 (全面清理可能残留的 UI 元素)
    $("#vibe-float-btn, #vibe-modal, #vibe-modal-mobile, .vibe-overlay").remove();

    // 1. 悬浮触发按钮
    const btn = $(`<div id="vibe-float-btn"><i class="fa-solid fa-wand-magic-sparkles"></i> <span>Vibe Edit</span></div>`);
    $("body").append(btn);

    // 2. 主模态框结构
    const modalHtml = `
        <div id="vibe-modal">
            <!-- 四角拉伸手柄 -->
            <div class="vibe-resize-handle vibe-resize-tl"></div>
            <div class="vibe-resize-handle vibe-resize-tr"></div>
            <div class="vibe-resize-handle vibe-resize-bl"></div>
            <div class="vibe-resize-handle vibe-resize-br"></div>

            <!-- 手机端顶部拉伸条 -->
            <div class="vibe-mobile-handle" id="vibe-mobile-resize">
                <div class="vibe-mobile-handle-bar"></div>
            </div>

            <!-- 标题栏 -->
            <div class="vibe-header" id="vibe-drag-header">
                <span class="vibe-title"><i class="fa-solid fa-pen-nib"></i> 局部重写</span>
                <button class="vibe-close-btn" id="vibe-close">×</button>
            </div>

            <!-- 内容区 -->
            <div class="vibe-content">
                <!-- 顶层常驻信息：字数统计与设置开关 -->
                <div class="vibe-infobar" style="display:flex;align-items:center;padding:0 4px 8px;font-size:0.9em;opacity:0.9;">
                    <div style="flex:1;">
                        已选: <strong id="vibe-selected-count">0</strong> | 
                        输出: <strong id="vibe-output-count">0</strong>
                    </div>
                    <div id="vibe-toggle-settings" style="cursor:pointer;padding:4px 8px;border-radius:4px;background:rgba(255,255,255,0.05);" title="调整字数参数">
                        <i class="fa-solid fa-gear"></i> 参数
                    </div>
                </div>

                <!-- 可折叠设置面板 -->
                <div id="vibe-settings-drawer" style="display:none;padding:10px;margin-bottom:10px;border-radius:8px;background:rgba(0,0,0,0.15);border:1px solid rgba(255,255,255,0.1);">
                    <div class="vibe-compact-controls" style="display:flex;flex-direction:column;gap:10px;">
                        <div style="display:flex;align-items:center;gap:10px;">
                            <label style="width:50px;">参考:</label>
                            <input type="number" id="vibe-ctx-number" value="1000" style="flex:1;padding:4px;border-radius:4px;border:1px solid var(--smart-theme-border-color);background:transparent;color:var(--smart-theme-body-color);">
                        </div>
                        <div style="display:flex;align-items:center;gap:10px;">
                            <label style="width:50px;">下限:</label>
                            <input type="number" id="vibe-out-min" value="0" style="flex:1;padding:4px;border-radius:4px;border:1px solid var(--smart-theme-border-color);background:transparent;color:var(--smart-theme-body-color);">
                        </div>
                        <div style="display:flex;align-items:center;gap:10px;">
                            <label style="width:50px;">上限:</label>
                            <input type="number" id="vibe-out-max" value="0" style="flex:1;padding:4px;border-radius:4px;border:1px solid var(--smart-theme-border-color);background:transparent;color:var(--smart-theme-body-color);">
                        </div>
                        <!-- 展开更多设置项 -->
                        <div class="vibe-toggle-more-settings" style="cursor:pointer;padding:6px;margin-top:6px;border-radius:4px;background:rgba(255,255,255,0.05);text-align:center;font-size:0.85em;border:1px solid rgba(255,255,255,0.1);">
                            <i class="fa-solid fa-chevron-down"></i> 展开更多设置项
                        </div>
                        <div class="vibe-more-settings-container" style="display:none;margin-top:8px;padding-top:8px;border-top:1px dashed rgba(255,255,255,0.15);"></div>
                    </div>
                </div>

                <div class="vibe-original-box" id="vibe-preview-text">...</div>
                <!-- 选区边界微调控件 -->
                <div class="vibe-boundary-adjust-bar" style="display:flex; justify-content:space-between; align-items:center; margin: 6px 0; font-size: 0.85em; opacity: 0.9;">
                    <div style="display:flex; align-items:center; gap:4px;">
                        <span style="opacity:0.7;">左边界:</span>
                        <button class="vibe-adjust-btn vibe-adjust-left-dec" title="向左扩大选区" style="padding: 2px 8px; border-radius:4px; border:1px solid var(--smart-theme-border-color); background:rgba(255,255,255,0.05); color:var(--smart-theme-body-color); cursor:pointer;">[ ◁ ]</button>
                        <button class="vibe-adjust-btn vibe-adjust-left-inc" title="向右缩小选区" style="padding: 2px 8px; border-radius:4px; border:1px solid var(--smart-theme-border-color); background:rgba(255,255,255,0.05); color:var(--smart-theme-body-color); cursor:pointer;">[ ▷ ]</button>
                    </div>
                    <div style="display:flex; align-items:center; gap:4px;">
                        <span style="opacity:0.7;">右边界:</span>
                        <button class="vibe-adjust-btn vibe-adjust-right-dec" title="向左缩小选区" style="padding: 2px 8px; border-radius:4px; border:1px solid var(--smart-theme-border-color); background:rgba(255,255,255,0.05); color:var(--smart-theme-body-color); cursor:pointer;">[ ◁ ]</button>
                        <button class="vibe-adjust-btn vibe-adjust-right-inc" title="向右扩大选区" style="padding: 2px 8px; border-radius:4px; border:1px solid var(--smart-theme-border-color); background:rgba(255,255,255,0.05); color:var(--smart-theme-body-color); cursor:pointer;">[ ▷ ]</button>
                    </div>
                </div>

                <textarea id="vibe-input" class="vibe-input" placeholder="输入指令 (例: '描写得更生动一点' / '改为心理活动')"></textarea>

                <textarea id="vibe-diff-view" class="vibe-input" placeholder="等待生成内容..."></textarea>
            </div>

            <!-- 底部按钮 -->
            <div class="vibe-footer">
                <button id="vibe-gen-btn" class="vibe-btn">
                    <i class="fa-solid fa-dice-d20"></i> 生成
                </button>
                <button id="vibe-apply-btn" class="vibe-btn" disabled>
                    <i class="fa-solid fa-check"></i> 应用
                </button>
            </div>
        </div>
    `;

    $("body").append(modalHtml);

    // 添加独立的移动端模态（与 PC 模态独立，供小屏设备使用）
    const mobileModalHtml = `
        <div id="vibe-modal-mobile">
            <div class="vibe-header" id="vibe-drag-header-mobile">
                <span class="vibe-title"><i class="fa-solid fa-pen-nib"></i> 局部重写</span>
                <button class="vibe-close-btn" id="vibe-close-mobile">×</button>
            </div>
            <div class="vibe-content">
                <div class="vibe-infobar" style="display:flex;align-items:center;padding-bottom:8px;font-size:0.9em;opacity:0.9;">
                    <div style="flex:1;">
                        已选: <strong id="vibe-selected-count-mobile">0</strong> | 
                        输出: <strong id="vibe-output-count-mobile">0</strong>
                    </div>
                    <div id="vibe-toggle-settings-mobile" style="cursor:pointer;padding:4px 8px;border-radius:4px;background:rgba(255,255,255,0.05);">
                        <i class="fa-solid fa-gear"></i>
                    </div>
                </div>

                <div id="vibe-settings-drawer-mobile" style="display:none;padding:8px;margin-bottom:8px;border-radius:6px;background:rgba(0,0,0,0.15);border:1px solid rgba(255,255,255,0.1);">
                    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;font-size:0.85em;">
                        <div>参考: <input type="number" id="vibe-ctx-number-mobile" value="1000" style="width:100%;background:transparent;border:1px solid var(--smart-theme-border-color);color:var(--smart-theme-body-color);border-radius:4px;padding:2px;"></div>
                        <div>下限: <input type="number" id="vibe-out-min-mobile" value="0" style="width:100%;background:transparent;border:1px solid var(--smart-theme-border-color);color:var(--smart-theme-body-color);border-radius:4px;padding:2px;"></div>
                        <div>上限: <input type="number" id="vibe-out-max-mobile" value="0" style="width:100%;background:transparent;border:1px solid var(--smart-theme-border-color);color:var(--smart-theme-body-color);border-radius:4px;padding:2px;"></div>
                    </div>
                    <!-- 展开更多设置项 -->
                    <div class="vibe-toggle-more-settings" style="cursor:pointer;padding:6px;margin-top:6px;border-radius:4px;background:rgba(255,255,255,0.05);text-align:center;font-size:0.85em;border:1px solid rgba(255,255,255,0.1);">
                        <i class="fa-solid fa-chevron-down"></i> 展开更多设置项
                    </div>
                    <div class="vibe-more-settings-container" style="display:none;margin-top:8px;padding-top:8px;border-top:1px dashed rgba(255,255,255,0.15);"></div>
                </div>

                <div class="vibe-original-box" id="vibe-preview-text-mobile">...</div>
                <!-- 选区边界微调控件 -->
                <div class="vibe-boundary-adjust-bar" style="display:flex; justify-content:space-between; align-items:center; margin: 6px 0; font-size: 0.85em; opacity: 0.9;">
                    <div style="display:flex; align-items:center; gap:4px;">
                        <span style="opacity:0.7;">左边界:</span>
                        <button class="vibe-adjust-btn vibe-adjust-left-dec" title="向左扩大选区" style="padding: 2px 8px; border-radius:4px; border:1px solid var(--smart-theme-border-color); background:rgba(255,255,255,0.05); color:var(--smart-theme-body-color); cursor:pointer;">[ ◁ ]</button>
                        <button class="vibe-adjust-btn vibe-adjust-left-inc" title="向右缩小选区" style="padding: 2px 8px; border-radius:4px; border:1px solid var(--smart-theme-border-color); background:rgba(255,255,255,0.05); color:var(--smart-theme-body-color); cursor:pointer;">[ ▷ ]</button>
                    </div>
                    <div style="display:flex; align-items:center; gap:4px;">
                        <span style="opacity:0.7;">右边界:</span>
                        <button class="vibe-adjust-btn vibe-adjust-right-dec" title="向左缩小选区" style="padding: 2px 8px; border-radius:4px; border:1px solid var(--smart-theme-border-color); background:rgba(255,255,255,0.05); color:var(--smart-theme-body-color); cursor:pointer;">[ ◁ ]</button>
                        <button class="vibe-adjust-btn vibe-adjust-right-inc" title="向右扩大选区" style="padding: 2px 8px; border-radius:4px; border:1px solid var(--smart-theme-border-color); background:rgba(255,255,255,0.05); color:var(--smart-theme-body-color); cursor:pointer;">[ ▷ ]</button>
                    </div>
                </div>

                <textarea id="vibe-input-mobile" class="vibe-input" placeholder="输入指令 (例: '描写得更生动一点')"></textarea>

                <textarea id="vibe-diff-view-mobile" class="vibe-input" placeholder="等待生成内容..."></textarea>
            </div>

            <div class="vibe-footer">
                <button id="vibe-gen-btn-mobile" class="vibe-btn">
                    <i class="fa-solid fa-dice-d20"></i> 生成
                </button>
                <button id="vibe-apply-btn-mobile" class="vibe-btn" disabled>
                    <i class="fa-solid fa-check"></i> 应用
                </button>
            </div>
        </div>
    `;
    $("body").append(mobileModalHtml);

    const modal = $("#vibe-modal");

    // 填充模态框高级设置项紧凑 HTML
    modal.find(".vibe-more-settings-container").html(getMoreSettingsHtml("_modal"));
    $("#vibe-modal-mobile").find(".vibe-more-settings-container").html(getMoreSettingsHtml("_modal_mobile"));

    bindInteractions(btn, modal);
    console.log("[Vibe Writer] v1.2.0 Loaded: TavernHelper API + Full-area Drag");
};

// ================= 交互逻辑 (拖拽 / 缩放 / 点击) =================

const bindInteractions = (btn, modal) => {
    // --- 0. 键盘快捷键支持 (Ctrl + Alt + V) ---
    $(window).on('keydown', (e) => {
        if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'v') {
            e.preventDefault();
            console.log('[Vibe] Keyboard shortcut triggered: Ctrl + Alt + V');
            
            // 自动判断视口决定唤起哪个模态框
            if (isMobileDevice()) {
                const mobileModal = $("#vibe-modal-mobile");
                if (mobileModal.length) openModal(mobileModal);
            } else {
                openModal(modal);
            }
        }
    });

    // --- 1. 基础事件 ---

    // 关闭（使用事件委托，避免重绘后丢失绑定）
    $(document).off('click.vibe', '#vibe-close').on('click.vibe', '#vibe-close', function (e) {
        e.preventDefault(); e.stopPropagation();
        console.log('[Vibe] Close button clicked');
        modal.removeClass('active');
    });

    // 选区边界微调事件绑定（支持长按连续调整，越按越快）
    const LONG_PRESS_DELAY   = 400;  // ms：超过此时间视为长按
    const REPEAT_INITIAL_MS  = 150;  // 长按初始重复间隔
    const REPEAT_FAST_MS     = 60;   // 长按最高速重复间隔
    const REPEAT_ACCEL_STEPS = 8;    // 经过多少次重复后达到最高速

    // 附加长按步进器到一个按钮元素
    const bindStepButton = (selector, side, delta) => {
        let pressTimer   = null;  // 长按延迟计时器
        let repeatTimer  = null;  // 重复调用计时器
        let repeatCount  = 0;     // 已重复次数（用于加速）
        let touchActive  = false; // 是否由 touch 触发（防止 touch+mouse 双触发）

        const stopRepeat = () => {
            clearTimeout(pressTimer);
            clearInterval(repeatTimer);
            pressTimer  = null;
            repeatTimer = null;
            repeatCount = 0;
        };

        const startRepeat = () => {
            // 立即调整一次（长按开始）
            adjustBoundary(side, delta);
            repeatCount = 0;
            // 用 setTimeout 模拟变速重复（setInterval 不支持动态间隔）
            const scheduleNext = () => {
                repeatCount++;
                // 线性插值：从 INITIAL 逐渐缩短到 FAST
                const t = Math.min(repeatCount / REPEAT_ACCEL_STEPS, 1);
                const interval = Math.round(REPEAT_INITIAL_MS + t * (REPEAT_FAST_MS - REPEAT_INITIAL_MS));
                repeatTimer = setTimeout(() => {
                    adjustBoundary(side, delta);
                    scheduleNext();
                }, interval);
            };
            scheduleNext();
        };

        $(document).on('mousedown', selector, function (e) {
            if (touchActive) return; // touch 已处理，忽略 mouse 事件
            e.preventDefault(); e.stopPropagation();
            stopRepeat();
            // 短按：立即调整一次
            adjustBoundary(side, delta);
            // 超过 LONG_PRESS_DELAY 后开始连续调整
            pressTimer = setTimeout(startRepeat, LONG_PRESS_DELAY);
        });

        $(document).on('mouseup mouseleave', selector, function () {
            stopRepeat();
        });

        // touchstart 必须用原生 addEventListener + { passive: false } 注册，
        // 否则浏览器会将其当作 passive listener，导致 preventDefault() 静默失效，
        // 系统长按菜单/手势会抢走这次触摸，连续调整无法工作。
        // 用 CSS selector 手动过滤 target，等效于 jQuery 事件委托。
        document.addEventListener('touchstart', function (e) {
            const target = e.target.closest(selector);
            if (!target) return;
            touchActive = true;
            e.preventDefault();
            e.stopPropagation();
            stopRepeat();
            adjustBoundary(side, delta);
            pressTimer = setTimeout(startRepeat, LONG_PRESS_DELAY);
        }, { passive: false });

        $(document).on('touchend touchcancel', selector, function () {
            stopRepeat();
            // 短暂延迟后重置 touchActive，避免立即跟随的 mousedown 误触
            setTimeout(() => { touchActive = false; }, 400);
        });
    };

    bindStepButton('.vibe-adjust-left-dec',  'left',  -1);
    bindStepButton('.vibe-adjust-left-inc',  'left',   1);
    bindStepButton('.vibe-adjust-right-dec', 'right', -1);
    bindStepButton('.vibe-adjust-right-inc', 'right',  1);

    // 展开更多设置项折叠逻辑
    $(document).on('click', '.vibe-toggle-more-settings', function (e) {
        e.preventDefault(); e.stopPropagation();
        const $container = $(this).siblings(".vibe-more-settings-container");
        const isVisible = $container.is(":visible");
        $container.slideToggle(200);
        $(this).find('i').toggleClass('fa-chevron-down fa-chevron-up');
        $(this).html(isVisible ? '<i class="fa-solid fa-chevron-down"></i> 展开更多设置项' : '<i class="fa-solid fa-chevron-up"></i> 收起设置项');
    });

    // 联动同步与可折叠菜单逻辑
    modal.find("#vibe-toggle-settings").on("click", function() {
        modal.find("#vibe-settings-drawer").slideToggle(200);
        $(this).toggleClass('active');
    });

    const $ctxNumber = modal.find("#vibe-ctx-number");
    const $outMin = modal.find('#vibe-out-min');
    const $outMax = modal.find('#vibe-out-max');



    // 监听输出框变化，允许手动编辑后直接应用
    const $diffView = modal.find('#vibe-diff-view');
    const $applyBtn = modal.find('#vibe-apply-btn');
    $diffView.on('input', function() {
        // 始终允许应用（空内容即为快速删除）
        $applyBtn.prop('disabled', false);
    });





    // 划词监听 - 即使模态打开也更新预览
    document.addEventListener("selectionchange", () => {
        // ── 移动端：所有决策（显示 or 隐藏）都推迟到防抖回调里执行。
        //   回调触发时重新调用 window.getSelection() 取最新选区，
        //   以"最终稳定态"为准做判断，彻底避免长按拖选过程中浏览器/
        //   系统产生的中间态事件（rangeCount 瞬间为 0 / text 瞬间为空）
        //   同步触发隐藏逻辑、打断尚未到期的 showFloatButton 调度。
        if (isMobileDevice()) {
            clearTimeout(vibeSelectionDebounce);
            vibeSelectionDebounce = setTimeout(() => {
                // ── 防抖到期，重新读取最新选区状态 ──
                const sel = window.getSelection();
                if (!sel || !sel.rangeCount) {
                    btn.hide();
                    return;
                }

                const text = sel.toString().trim();
                if (text.length < 1) {
                    const isAnyModalActive = $("#vibe-modal").hasClass("active") || $("#vibe-modal-mobile").hasClass("active");
                    if (!btn.is(":hover") || isAnyModalActive) btn.hide();
                    return;
                }

                const range = sel.getRangeAt(0);
                const mesBlock = $(range.commonAncestorContainer).closest(".mes_text");
                if (!mesBlock.length) {
                    const isAnyModalActive = $("#vibe-modal").hasClass("active") || $("#vibe-modal-mobile").hasClass("active");
                    if (!btn.is(":hover") || isAnyModalActive) btn.hide();
                    return;
                }

                // 选区有效，更新状态变量（避免中间态污染）
                selectedRange = range;
                selectedText = text;
                const mesDiv = mesBlock.closest(".mes");
                targetMesId = mesDiv.attr("mesid") || mesDiv.attr("id");

                // 初始化物理选区偏移，用于边界微调
                const fullText = mesBlock.text();
                const offsets = getSelectionOffsets(mesBlock[0], range);
                // 同时锁定原始 Markdown 物理区间（rawStart/rawEnd），避免后续重新模糊搜索
                // 使用与 runGeneration 完全相同的取数路径（TavernHelper.getChatMessages），
                // 确保选中时锁定坐标与生成时应用坐标面对的是同一份字符串。
                const _rawMesId     = mesDiv.attr("mesid") || mesDiv.attr("id");
                const _rawIdx       = parseInt(_rawMesId, 10);
                let _origMsgText = '';
                if (typeof TavernHelper !== 'undefined' && !isNaN(_rawIdx)) {
                    const _msgs = TavernHelper.getChatMessages(_rawIdx);
                    _origMsgText = (_msgs && _msgs.length) ? _msgs[0].message : '';
                }
                const _leftCtx     = fullText.substring(Math.max(0, offsets.start - 30), offsets.start);
                const _rightCtx    = fullText.substring(offsets.end, offsets.end + 30);
                const _initialRange = _origMsgText ? findRawRange(_origMsgText, text, _leftCtx, _rightCtx) : null;
                $("#vibe-modal, #vibe-modal-mobile").data("vibe-selection-data", {
                    fullText:    fullText,
                    start:       offsets.start,
                    end:         offsets.end,
                    rawStart:    _initialRange ? _initialRange.start : null,
                    rawEnd:      _initialRange ? _initialRange.end   : null,
                    origMsgText: _origMsgText
                });

                if (!targetMesId) {
                    btn.hide();
                    return;
                }

                const isAnyModalActive = $("#vibe-modal").hasClass("active") || $("#vibe-modal-mobile").hasClass("active");
                if (!isAnyModalActive) {
                    showFloatButton(btn, range);
                } else {
                    btn.hide();
                }

                // 更新已选字符计数和预览（更新当前活跃的模态框）
                try {
                    const activeModal = $("#vibe-modal-mobile").hasClass("active") ? $("#vibe-modal-mobile") : modal;
                    const pickActive = (baseId) => {
                        let $el = activeModal.find('#' + baseId);
                        if ($el.length) return $el;
                        return activeModal.find('#' + baseId + '-mobile');
                    };

                    const cnt = selectedText.length;
                    pickActive('vibe-selected-count').text(cnt);
                    pickActive('vibe-preview-text').text(selectedText);

                    const autoMin = Math.max(1, Math.floor(cnt * 0.9));
                    const autoMax = Math.max(1, Math.ceil(cnt * 1.1));

                    const $outMin = pickActive('vibe-out-min');
                    const $outMax = pickActive('vibe-out-max');
                    const curMin = parseInt($outMin.val(), 10);
                    const curMax = parseInt($outMax.val(), 10);

                    const prevAutoMin = activeModal.data('vibe-prev-automin') || 0;
                    const prevAutoMax = activeModal.data('vibe-prev-automax') || 0;

                    if ((!curMin && !curMax) || (curMin === prevAutoMin && curMax === prevAutoMax)) {
                        $outMin.val(autoMin);
                        $outMax.val(autoMax);
                        activeModal.data('vibe-prev-automin', autoMin);
                        activeModal.data('vibe-prev-automax', autoMax);
                    }

                    pickActive('vibe-output-count').text(0);
                    pickActive('vibe-gen-btn').prop('disabled', false);
                } catch (e) { /* ignore */ }
            }, 250);

            // 移动端直接返回，等待防抖回调统一决策
            return;
        }

        // ── PC 端：保持原有"立即响应"体验，无延迟 ──
        const selection = window.getSelection();
        if (!selection.rangeCount) {
            btn.hide();
            return;
        }

        const text = selection.toString().trim();
        if (text.length >= 1) {
            const range = selection.getRangeAt(0);
            const mesBlock = $(range.commonAncestorContainer).closest(".mes_text");

            if (mesBlock.length) {
                selectedRange = range;
                selectedText = text;
                const mesDiv = mesBlock.closest(".mes");
                targetMesId = mesDiv.attr("mesid") || mesDiv.attr("id");

                // 初始化物理选区偏移，用于边界微调
                const fullText = mesBlock.text();
                const offsets = getSelectionOffsets(mesBlock[0], range);
                // 同时锁定原始 Markdown 物理区间（rawStart/rawEnd），避免后续重新模糊搜索
                // 使用与 runGeneration 完全相同的取数路径（TavernHelper.getChatMessages），
                // 确保选中时锁定坐标与生成时应用坐标面对的是同一份字符串。
                const _rawMesId2     = mesDiv.attr("mesid") || mesDiv.attr("id");
                const _rawIdx2       = parseInt(_rawMesId2, 10);
                let _origMsgText2 = '';
                if (typeof TavernHelper !== 'undefined' && !isNaN(_rawIdx2)) {
                    const _msgs2 = TavernHelper.getChatMessages(_rawIdx2);
                    _origMsgText2 = (_msgs2 && _msgs2.length) ? _msgs2[0].message : '';
                }
                const _leftCtx2    = fullText.substring(Math.max(0, offsets.start - 30), offsets.start);
                const _rightCtx2   = fullText.substring(offsets.end, offsets.end + 30);
                const _initialRange2 = _origMsgText2 ? findRawRange(_origMsgText2, text, _leftCtx2, _rightCtx2) : null;
                $("#vibe-modal, #vibe-modal-mobile").data("vibe-selection-data", {
                    fullText:    fullText,
                    start:       offsets.start,
                    end:         offsets.end,
                    rawStart:    _initialRange2 ? _initialRange2.start : null,
                    rawEnd:      _initialRange2 ? _initialRange2.end   : null,
                    origMsgText: _origMsgText2
                });

                if (targetMesId) {
                    const isAnyModalActive = $("#vibe-modal").hasClass("active") || $("#vibe-modal-mobile").hasClass("active");
                    if (!isAnyModalActive) {
                        clearTimeout(vibeSelectionDebounce);
                        vibeSelectionDebounce = setTimeout(() => {
                            showFloatButton(btn, range);
                        }, 0);
                    } else {
                        btn.hide();
                    }

                    // 更新已选字符计数和预览（更新当前活跃的模态框）
                    try {
                        const activeModal = $("#vibe-modal-mobile").hasClass("active") ? $("#vibe-modal-mobile") : modal;
                        const pickActive = (baseId) => {
                            let $el = activeModal.find('#' + baseId);
                            if ($el.length) return $el;
                            return activeModal.find('#' + baseId + '-mobile');
                        };

                        const cnt = selectedText.length;
                        pickActive('vibe-selected-count').text(cnt);
                        pickActive('vibe-preview-text').text(selectedText);

                        const autoMin = Math.max(1, Math.floor(cnt * 0.9));
                        const autoMax = Math.max(1, Math.ceil(cnt * 1.1));

                        const $outMin = pickActive('vibe-out-min');
                        const $outMax = pickActive('vibe-out-max');
                        const curMin = parseInt($outMin.val(), 10);
                        const curMax = parseInt($outMax.val(), 10);

                        const prevAutoMin = activeModal.data('vibe-prev-automin') || 0;
                        const prevAutoMax = activeModal.data('vibe-prev-automax') || 0;

                        if ((!curMin && !curMax) || (curMin === prevAutoMin && curMax === prevAutoMax)) {
                            $outMin.val(autoMin);
                            $outMax.val(autoMax);
                            activeModal.data('vibe-prev-automin', autoMin);
                            activeModal.data('vibe-prev-automax', autoMax);
                        }

                        pickActive('vibe-output-count').text(0);
                        pickActive('vibe-gen-btn').prop('disabled', false);
                    } catch (e) { /* ignore */ }

                    return;
                }
            }
        }

        // 选区无效 / 不在 .mes_text 内 / 长度不足
        const isAnyModalActive = $("#vibe-modal").hasClass("active") || $("#vibe-modal-mobile").hasClass("active");
        if (!btn.is(":hover") || isAnyModalActive) {
            btn.hide();
        }
    });

    // 按钮点击 (呼出窗口) —— 同时支持触摸与鼠标，避免 touchend+click 双触发
    let vibeBtnTriggered = false;
    const triggerOpen = (e) => {
        e.preventDefault(); e.stopPropagation();
        if (vibeBtnTriggered) return;
        vibeBtnTriggered = true;
        setTimeout(() => { vibeBtnTriggered = false; }, 300);

        try {
            if (isMobileDevice()) {
                const mobileModal = $("#vibe-modal-mobile");
                if (mobileModal && mobileModal.length) {
                    openModal(mobileModal);
                    btn.hide();
                    return;
                }
            }
            // 桌面默认行为
            openModal(modal);
            if (modal && modal.hasClass && modal.hasClass('active')) {
                btn.hide();
            } else {
                btn.show();
            }
        } catch (err) {
            console.error('[Vibe] openModal error', err);
            try { btn.show(); } catch (e) { }
        }
    };
    // touchend 处理移动端点击；mousedown 仅在非移动端触发，避免触摸设备双触发
    btn.on("touchend", triggerOpen);
    btn.on("mousedown", (e) => { if (!isMobileDevice()) triggerOpen(e); });

    // 生成与应用（使用事件委托，避免重绘后丢失绑定）
    $(document).off('click.vibe', '#vibe-gen-btn').on('click.vibe', '#vibe-gen-btn', async function (e) {
        e.preventDefault(); e.stopPropagation();
        if ($(this).prop('disabled') || isGenerating) return;
        console.log('[Vibe] Generate button clicked');
        await runGeneration(modal);
    });

    $(document).off('click.vibe', '#vibe-apply-btn').on('click.vibe', '#vibe-apply-btn', async function (e) {
        e.preventDefault(); e.stopPropagation();
        console.log('[Vibe] Apply button clicked');
        await applyChanges(modal);
    });

    // 监听输出框输入，实时启用/禁用应用按钮
    $(document).off('input.vibe', '#vibe-diff-view, #vibe-diff-view-mobile').on('input.vibe', '#vibe-diff-view, #vibe-diff-view-mobile', function () {
        const val = $(this).val() || '';
        const modalBox = $(this).closest("#vibe-modal, #vibe-modal-mobile");
        const btnId = modalBox.attr('id') === 'vibe-modal' ? '#vibe-apply-btn' : '#vibe-apply-btn-mobile';
        $(btnId).prop('disabled', val.trim().length === 0);
    });

    // --- 移动端独立交互绑定（仅当移动模态存在时） ---
    const mobileModal = $("#vibe-modal-mobile");
    if (mobileModal && mobileModal.length) {
        // 关闭按钮
        $(document).off('click.vibe', '#vibe-close-mobile').on('click.vibe', '#vibe-close-mobile', function (e) {
            e.preventDefault(); e.stopPropagation();
            mobileModal.removeClass('active');
        });

        mobileModal.find('#vibe-toggle-settings-mobile').on('click', function() {
            mobileModal.find('#vibe-settings-drawer-mobile').slideToggle(200);
        });

        const $m_ctxNumber = mobileModal.find('#vibe-ctx-number-mobile');

        const $m_outMin = mobileModal.find('#vibe-out-min-mobile');
        const $m_outMax = mobileModal.find('#vibe-out-max-mobile');

        const $m_diffView = mobileModal.find('#vibe-diff-view-mobile');
        const $m_applyBtn = mobileModal.find('#vibe-apply-btn-mobile');

        $m_diffView.on('input', function() {
            // 始终允许应用（空内容即为快速删除）
            $m_applyBtn.prop('disabled', false);
        });






        // 生成与应用（移动端）
        $(document).off('click.vibe', '#vibe-gen-btn-mobile').on('click.vibe', '#vibe-gen-btn-mobile', async function (e) {
            e.preventDefault(); e.stopPropagation();
            if ($(this).prop('disabled') || isGenerating) return;
            console.log('[Vibe] Generate button clicked (mobile)');
            await runGeneration(mobileModal);
        });

        $(document).off('click.vibe', '#vibe-apply-btn-mobile').on('click.vibe', '#vibe-apply-btn-mobile', async function (e) {
            e.preventDefault(); e.stopPropagation();
            console.log('[Vibe] Apply button clicked (mobile)');
            await applyChanges(mobileModal);
        });
    }

    // --- 2. PC 端全区域拖拽 (Full-area Draggable) ---
    const modalEl = document.getElementById("vibe-modal");

    let isDragging = false, startX, startY, initialLeft, initialTop;

    // 判断是否为交互元素（不应触发拖拽）
    const isInteractiveElement = (el) => {
        if (!el) return false;
        const tag = el.tagName.toUpperCase();
        if (['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT', 'OPTION', 'LABEL'].includes(tag)) return true;
        if (el.type === 'range') return true;
        if (el.classList && (el.classList.contains('vibe-resize-handle') || el.classList.contains('vibe-close-btn'))) return true;
        // 检查父级是否为交互元素
        if (el.closest && el.closest('button, .vibe-btn, .vibe-close-btn, .vibe-resize-handle, input, textarea')) return true;
        return false;
    };


    // 整个模态框区域均可拖拽（排除交互元素）
    // 【关键修复】使用冒泡阶段（去掉 capture: true），这样手柄的 stopPropagation() 才能真正阻止拖拽触发

    // 坐标命中检测：判断 (x,y) 是否落在任意缩放手柄的区域内
    // 比 e.target.closest() 更可靠，因为 background:transparent 的元素事件可能穿透
    const isOverResizeHandle = (x, y) => {
        const handles = modalEl.querySelectorAll('.vibe-resize-handle');
        for (const h of handles) {
            const r = h.getBoundingClientRect();
            if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
        }
        return false;
    };

    // 在捕获阶段最早拦截：如果点击坐标在手柄上，彻底阻断事件链
    modalEl.addEventListener('mousedown', (e) => {
        if (isMobileDevice()) return;
        if (isOverResizeHandle(e.clientX, e.clientY)) {
            // 不阻止传播，让手柄的 onmousedown 正常触发，仅标记禁止拖拽
            return;
        }
    }, { capture: true });
    // 整个模态框区域均可拖拽（排除交互元素）—— 冒泡阶段，手柄的 stopPropagation 可正常阻断
    modalEl.addEventListener('mousedown', (e) => {
        if (isMobileDevice()) return;
        if (isOverResizeHandle(e.clientX, e.clientY)) return; // 坐标命中检测，比 e.target 更可靠
        if (isInteractiveElement(e.target)) return;
        if (cornerResizeState && cornerResizeState.isResizing) return;

        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;

        const rect = modalEl.getBoundingClientRect();
        initialLeft = rect.left;
        initialTop = rect.top;

        modalEl.style.transform = "none";
        modalEl.style.left = initialLeft + "px";
        modalEl.style.top = initialTop + "px";

        window.addEventListener('mousemove', onDrag, { capture: true });
        window.addEventListener('mouseup', stopDrag, { capture: true });
    }); // 冒泡阶段


    function onDrag(e) {
        if (!isDragging) return;
        // 缩放状态下拒绝移动
        if (cornerResizeState && cornerResizeState.isResizing) return;
        
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        let newLeft = initialLeft + dx;
        let newTop = initialTop + dy;

        // 边界限制：确保标题栏在视口内
        const viewportW = window.innerWidth;
        const viewportH = window.innerHeight;
        const modalW = modalEl.offsetWidth;

        newLeft = Math.max(-modalW + 50, Math.min(newLeft, viewportW - 50));
        newTop = Math.max(0, Math.min(newTop, viewportH - 40));

        modalEl.style.left = `${newLeft}px`;
        modalEl.style.top = `${newTop}px`;
    }


    function stopDrag() {
        isDragging = false;
        window.removeEventListener('mousemove', onDrag, { capture: true });
        window.removeEventListener('mouseup', stopDrag, { capture: true });
    }


    // --- 3. 四角拉伸功能 (Corner Resize) ---
    let cornerResizeState = {
        isResizing: false,
        direction: null,
        startX: 0,
        startY: 0,
        initialWidth: 0,
        initialHeight: 0,
        initialLeft: 0,
        initialTop: 0
    };

    const setupCornerResize = () => {
        const corners = [
            { selector: '.vibe-resize-tl', dir: 'tl' },  // top-left
            { selector: '.vibe-resize-tr', dir: 'tr' },  // top-right
            { selector: '.vibe-resize-bl', dir: 'bl' },  // bottom-left
            { selector: '.vibe-resize-br', dir: 'br' },  // bottom-right
        ];

        corners.forEach(({ selector, dir }) => {
            const handle = modalEl.querySelector(selector);
            if (!handle) return;

            handle.onmousedown = (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                if (isMobileDevice()) return;

                isDragging = false; 
                cornerResizeState.isResizing = true;
                cornerResizeState.direction = dir;
                cornerResizeState.startX = e.clientX;
                cornerResizeState.startY = e.clientY;

                const rect = modalEl.getBoundingClientRect();
                cornerResizeState.initialWidth = rect.width;
                cornerResizeState.initialHeight = rect.height;
                cornerResizeState.initialLeft = rect.left;
                cornerResizeState.initialTop = rect.top;

                modalEl.style.transform = "none";
                modalEl.style.left = cornerResizeState.initialLeft + "px";
                modalEl.style.top = cornerResizeState.initialTop + "px";

                window.addEventListener('mousemove', onCornerResize, { capture: true });
                window.addEventListener('mouseup', stopCornerResize, { capture: true });
            };
        });

    };

    function onCornerResize(e) {
        if (!cornerResizeState.isResizing) return;
        
        // 缩放时强制关闭拖拽标志
        isDragging = false;

        const dx = e.clientX - cornerResizeState.startX;
        const dy = e.clientY - cornerResizeState.startY;
        const dir = cornerResizeState.direction;

        let newWidth = cornerResizeState.initialWidth;
        let newHeight = cornerResizeState.initialHeight;
        let newLeft = cornerResizeState.initialLeft;
        let newTop = cornerResizeState.initialTop;

        if (dir === 'tl') {
            newWidth = cornerResizeState.initialWidth - dx;
            newHeight = cornerResizeState.initialHeight - dy;
            newLeft = cornerResizeState.initialLeft + dx;
            newTop = cornerResizeState.initialTop + dy;
        } else if (dir === 'tr') {
            newWidth = cornerResizeState.initialWidth + dx;
            newHeight = cornerResizeState.initialHeight - dy;
            newTop = cornerResizeState.initialTop + dy;
        } else if (dir === 'bl') {
            newWidth = cornerResizeState.initialWidth - dx;
            newHeight = cornerResizeState.initialHeight + dy;
            newLeft = cornerResizeState.initialLeft + dx;
        } else if (dir === 'br') {
            newWidth = cornerResizeState.initialWidth + dx;
            newHeight = cornerResizeState.initialHeight + dy;
        }

        // 最小尺寸约束
        newWidth = Math.max(300, newWidth);
        newHeight = Math.max(200, newHeight);

        // 边界约束：确保标题栏在视口内
        const viewportW = window.innerWidth;
        const viewportH = window.innerHeight;
        if (newLeft < 0) newLeft = 0;
        if (newTop < 0) newTop = 0;
        if (newLeft + 50 > viewportW) newLeft = viewportW - 50;
        if (newTop + 40 > viewportH) newTop = viewportH - 40;

        modalEl.style.width = `${newWidth}px`;
        modalEl.style.height = `${newHeight}px`;
        modalEl.style.left = `${newLeft}px`;
        modalEl.style.top = `${newTop}px`;
    }


    function stopCornerResize() {
        cornerResizeState.isResizing = false;
        cornerResizeState.direction = null;
        window.removeEventListener('mousemove', onCornerResize, { capture: true });
        window.removeEventListener('mouseup', stopCornerResize, { capture: true });
    }


    setupCornerResize();


};

// ================= 辅助功能 =================

const showFloatButton = (btn, range) => {
    const rect = range.getBoundingClientRect();
    const scrollTop = $(window).scrollTop();
    // 移动端：放在选区下方，避免遮挡系统选择手柄；PC：放在选区上方
    const offsetY = isMobileDevice()
        ? (rect.bottom + scrollTop + 12)
        : (rect.top + scrollTop - 45);
    btn.css({
        top: offsetY + "px",
        left: Math.max(8, rect.left + (rect.width / 2) - (btn.width() / 2)) + "px",
        display: "flex"
    });
};

const openModal = (modal) => {
    // 互斥保护：打开当前模态时，确保另一个模态被隐藏，且浮动按钮立即消失
    $("#vibe-modal, #vibe-modal-mobile").not(modal).removeClass("active");
    $("#vibe-float-btn").hide();

    // 辅助函数：在模态框内查找元素，自动尝试 -mobile 后缀
    const pick = (baseId) => {
        let $el = modal.find('#' + baseId);
        if ($el.length) return $el;
        return modal.find('#' + baseId + '-mobile');
    };

    // 选区判定与提示
    const isValidSelection = selectedText && selectedText.trim().length >= 1;
    
    if (!isValidSelection) {
        // 如果在没有有效选区时打开，需调用酒馆原生的提示组件
        if (typeof toastr !== 'undefined') {
            toastr.warning("当前未选中任何文字，请先划选 AI 的回复片段。");
        }
        pick('vibe-preview-text').text("未选择文本");
    } else {
        // 填充预览 (有效选区)
        const displayOriginal = selectedText.length > 100 ? selectedText.substring(0, 100) + "..." : selectedText;
        pick('vibe-preview-text').text(`"${displayOriginal}"`);
    }

    const winW = window.innerWidth;
    const winH = window.innerHeight;

    // PC端每次打开重置回居中，并根据视口自适应大小 (保持 3:4 比例)
    if (!isMobileDevice()) {
        if (!modal.hasClass("active")) {
            // 默认设置为 3:4 竖版比例
            let defaultW = Math.min(500, winW * 0.5);
            let defaultH = defaultW * 1.333; 
            
            // 如果高度超出视口，按比例缩放宽度
            if (defaultH > winH * 0.85) {
                defaultH = winH * 0.85;
                defaultW = defaultH * 0.75;
            }

            modal[0].style.width = `${defaultW}px`;
            modal[0].style.height = `${defaultH}px`;
            modal[0].style.transform = "translate(-50%, -50%)";
            modal[0].style.top = "50%";
            modal[0].style.left = "50%";
            modal[0].style.bottom = '';
            
            // 默认隐藏设置菜单
            modal.find("#vibe-settings-drawer").hide();
        }
    } else {
        // 移动端全屏沉浸式模式：清除所有内联样式，让 CSS 全屏规则完全生效
        modal.find("#vibe-settings-drawer-mobile").hide();
        modal[0].style.cssText = '';  // 彻底清除内联样式，交由 CSS 接管
    }

    modal.addClass("active");
    // 强制同步重排，确保 display 切换在本帧内立即生效并重绘
    // （规避部分移动端 WebView / 响应式视口下 fixed+100% 元素延迟重绘的问题）
    void modal[0].offsetHeight;
    // 聚焦输入框（自动兼容 PC/Mobile ID）
    setTimeout(() => pick('vibe-input').focus(), 100);

    // 清理上一次的输出内容，避免残留
    pick('vibe-diff-view').val('');

    // 更新已选数量与输出默认范围（如果存在选中文本）
    try {
        const cnt = selectedText ? selectedText.length : 0;
        pick('vibe-selected-count').text(cnt);

        const autoMin = Math.max(1, Math.floor(cnt * 0.9));
        const autoMax = Math.max(1, Math.ceil(cnt * 1.1));

        const $outMin = pick('vibe-out-min');
        const $outMax = pick('vibe-out-max');
        const curMin = parseInt($outMin.val(), 10);
        const curMax = parseInt($outMax.val(), 10);

        const prevAutoMin = modal.data('vibe-prev-automin') || 0;
        const prevAutoMax = modal.data('vibe-prev-automax') || 0;

        if (cnt > 0 && ((!curMin && !curMax) || (curMin === prevAutoMin && curMax === prevAutoMax))) {
            $outMin.val(autoMin);
            $outMax.val(autoMax);
            modal.data('vibe-prev-automin', autoMin);
            modal.data('vibe-prev-automax', autoMax);
        }

        pick('vibe-output-count').text(0);

        // 初始按钮状态：无选区时禁用生成，应用按钮取决于输出框是否为空（支持手动输入后应用）
        const applyBtn = pick('vibe-apply-btn');
        const genBtn = pick('vibe-gen-btn');
        
        genBtn.prop('disabled', !isValidSelection);
        // 无选区且无输出内容时禁用应用
        const diffVal = pick('vibe-diff-view').val() || '';
        applyBtn.prop('disabled', !isValidSelection && !diffVal.trim());

        // 每次打开模态框时，同步高级设置面板的状态
        syncSettingsUI();

    } catch (e) { /* ignore */ }
};

// ================= 核心：AI 生成逻辑 (TavernHelper API) =================
// 提示词
// 统一构建改写任务内容
const buildVibeTaskContent = (preceding, target, following, instruction, outMin, outMax) => {
    let content = '';
    if (preceding) content += `【前文参考】\n${preceding}\n\n`;
    content += `【需要改写的目标片段】\n${target}\n\n`;
    if (following) content += `【后文参考】\n${following}\n\n`;
    content += `【改写要求】\n${instruction}\n`;
    if (outMax > 0) {
        content += `\n【重要要求】请严格控制改写后的正文字数。最终输出的纯正文必须在 ${outMin} 到 ${outMax} 个字符之间。`;
    }
    return content;
};

// 根据字符上限收集前文与后文
const getContextData = (chatData, targetIndex, charLimit) => {
    const targetMsg = chatData[targetIndex] || { mes: '', name: '' };
    const fullTarget = targetMsg.mes || '';
    const sel = selectedText || '';

    // 在目标消息中定位选中文本的位置
    let idx = fullTarget.indexOf(sel);
    if (idx === -1) idx = 0;

    // 前文：目标消息中选区之前的部分 + 向前拼接历史消息，直到达到 charLimit
    let preceding = fullTarget.slice(0, idx).trim();
    let i = targetIndex - 1;
    while ((preceding.length < charLimit) && i >= 0) {
        const m = chatData[i];
        const piece = `${m.name || 'Unknown'}: ${m.mes}`;
        preceding = piece + '\n\n' + preceding;
        i--;
    }
    // 保证长度不超过 charLimit，保留结尾内容以便衔接
    if (preceding.length > charLimit) {
        preceding = preceding.slice(-charLimit);
    }

    // 后文：目标消息中选区之后的部分 + 向后拼接未来消息
    let following = fullTarget.slice(idx + sel.length).trim();
    i = targetIndex + 1;
    while ((following.length < charLimit) && i < chatData.length) {
        const m = chatData[i];
        const piece = `${m.name || 'Unknown'}: ${m.mes}`;
        following = following + '\n\n' + piece;
        i++;
    }
    if (following.length > charLimit) {
        following = following.slice(0, charLimit);
    }

    return { preceding: preceding.trim(), following: following.trim(), target: sel };
};

const runGeneration = async (modal) => {
    if (isGenerating) {
        toastr.warning('已有改写正在生成中，请稍候');
        return;
    }
    isGenerating = true;

    const pick = (base) => {
        let $el = modal.find('#' + base);
        if ($el && $el.length) return $el;
        $el = modal.find('#' + base + '-mobile');
        return $el;
    };

    // 添加正在生成标记
    const $gBtn = pick('vibe-gen-btn') || modal.find('#vibe-gen-btn, #vibe-gen-btn-mobile');
    $gBtn.addClass('vibe-gen-loading');
    $('#vibe-gen-btn, #vibe-gen-btn-mobile').prop('disabled', true);
    const $allGenBtns = $('#vibe-gen-btn, #vibe-gen-btn-mobile');
    $allGenBtns.each(function () {
        const $btn = $(this);
        if (!$btn.data('vibe-original-html')) {
            $btn.data('vibe-original-html', $btn.html());
        }
        $btn.html('<i class="fa-solid fa-spinner fa-spin"></i> 加载中');
    });

    const rawInstruction = (pick('vibe-input') && pick('vibe-input').val()) || '';
    let instruction = rawInstruction ? String(rawInstruction).trim() : "";
    // 生成时进行校验
    const ctxInput = (pick('vibe-ctx-number') && pick('vibe-ctx-number').val()) || (pick('vibe-ctx-number-mobile') && pick('vibe-ctx-number-mobile').val());
    let charLimit = parseInt(ctxInput, 10);
    if (isNaN(charLimit)) charLimit = 1000;
    charLimit = Math.max(10, charLimit); // 基础保底

    const outputBox = pick('vibe-diff-view');


    // 允许用户不输入指令，使用安全默认提示直接重写
    if (!instruction) {
        instruction = "请直接重写目标片段，保持原意，改善语言表达与连贯性，不添加额外解释。";
    }

    outputBox.val(`正在思考...`);

    // 用于在 finally 中恢复模型与清理标签
    let tagInjected = false;
    let injectedMsgId = null;
    let originalModel = null;
    let stSettings = null;
    let apiSource = null;

    try {
        // 1. 获取目标索引
        const targetIndex = parseInt(targetMesId, 10);
        if (isNaN(targetIndex)) throw new Error("无法解析消息 ID");

        if (typeof TavernHelper === 'undefined') {
            throw new Error("请确保已安装并启用酒馆助手 (TavernHelper) 扩展！");
        }

        // 2. 注入 <vibe-edit> 标签到目标消息中
        const preMessages = TavernHelper.getChatMessages(targetIndex);
        if (!preMessages || !preMessages.length) throw new Error("无法获取目标楼层消息");
        const origMsgText = preMessages[0].message;

        // 优先使用选中时已锁定的原始 Markdown 物理区间（rawStart/rawEnd），
        // 避免对可能已经很短的碎片文字重新做全文模糊搜索。
        // 双重保险：只有当锁定坐标截出的文字经 normalize() 后与当前 selectedText 一致时，
        // 才信任这段坐标；否则视为坐标已失效，退回 findRawRange 兜底。
        const _selData   = ($("#vibe-modal-mobile").hasClass("active")
                            ? $("#vibe-modal-mobile")
                            : $("#vibe-modal")).data("vibe-selection-data");
        const _hasLocked = _selData &&
                           _selData.rawStart !== null && _selData.rawStart !== undefined &&
                           _selData.rawEnd   !== null && _selData.rawEnd   !== undefined &&
                           _selData.rawStart < _selData.rawEnd &&
                           normalize(origMsgText.substring(_selData.rawStart, _selData.rawEnd)) === normalize(selectedText);
        const _gLeftCtx  = (_selData && _selData.fullText)
            ? _selData.fullText.substring(Math.max(0, _selData.start - 30), _selData.start) : '';
        const _gRightCtx = (_selData && _selData.fullText)
            ? _selData.fullText.substring(_selData.end, _selData.end + 30) : '';
        const range = _hasLocked
            ? { start: _selData.rawStart, end: _selData.rawEnd }
            : findRawRange(origMsgText, selectedText, _gLeftCtx, _gRightCtx);

        if (range) {
            const matchedRawText = origMsgText.substring(range.start, range.end);
            const taggedMsg = origMsgText.substring(0, range.start) +
                              `<vibe-edit>${matchedRawText}</vibe-edit>` +
                              origMsgText.substring(range.end);
            await TavernHelper.setChatMessages([{
                message_id: targetIndex,
                message: taggedMsg
            }]);
            tagInjected = true;
            injectedMsgId = targetIndex;
            console.log('[Vibe Writer] <vibe-edit> 标签已注入，区间来源:', _hasLocked ? '已锁定' : '模糊搜索', range);
        } else {
            console.warn('[Vibe Writer] 定位失败，跳过标签注入（将依赖模糊匹配回退）');
        }

        // 3. 重新获取（可能已带标签的）聊天数据用于上下文
        const ST = window.SillyTavern?.getContext?.();
        const chatData = ST?.chat || window.chat || [];
        if (!chatData[targetIndex]) throw new Error("无法在聊天记录中定位此消息");

        // 4. 获取前后文 (复用原有的 getContextData)
        const { preceding, following, target } = getContextData(chatData, targetIndex, charLimit);

        // 获取用户设定的输出长度约束
        const outMin = parseInt((pick('vibe-out-min') && pick('vibe-out-min').val()) || 0, 10) || 0;
        const outMax = parseInt((pick('vibe-out-max') && pick('vibe-out-max').val()) || 0, 10) || 0;

        // 构建统一的任务内容
        const taskContent = buildVibeTaskContent(preceding, target, following, instruction, outMin, outMax);

        // 5. 模型管理：若是 sync 模式并且选定了特定模型，则临时切换主 API 活跃模型
        if (vibeSettings.sync_with_st_model) {
            try {
                stSettings = ST?.chatCompletionSettings;
                apiSource = stSettings?.chat_completion_source;
                originalModel = ST?.getChatCompletionModel?.();

                if (vibeSettings.selected_st_model && originalModel !== vibeSettings.selected_st_model && stSettings && apiSource) {
                    const setChatCompletionModel = (sett, src, modelName) => {
                        const map = {
                            'claude': 'claude_model', 'openai': 'openai_model', 'makersuite': 'google_model',
                            'vertexai': 'vertexai_model', 'openrouter': 'openrouter_model', 'ai21': 'ai21_model',
                            'mistralai': 'mistralai_model', 'custom': 'custom_model', 'cohere': 'cohere_model',
                            'perplexity': 'perplexity_model', 'groq': 'groq_model', 'siliconflow': 'siliconflow_model',
                            'minimax': 'minimax_model', 'electronhub': 'electronhub_model', 'chutes': 'chutes_model',
                            'nanogpt': 'nanogpt_model', 'deepseek': 'deepseek_model', 'aimlapi': 'aimlapi_model',
                            'xai': 'xai_model', 'pollinations': 'pollinations_model', 'moonshot': 'moonshot_model',
                            'fireworks': 'fireworks_model', 'cometapi': 'cometapi_model', 'zai': 'zai_model',
                            'workers_ai': 'workers_ai_model'
                        };
                        const key = map[src];
                        if (key) sett[key] = modelName;
                    };

                    setChatCompletionModel(stSettings, apiSource, vibeSettings.selected_st_model);

                    // 同步酒馆原生 UI 下拉框的选中项值以保持双向联动
                    const getActiveModelSelector = (src) => {
                        const map = {
                            'openai': '#model_openai_select', 'claude': '#model_claude_select', 'openrouter': '#model_openrouter_select',
                            'makersuite': '#model_google_select', 'vertexai': '#model_vertexai_select', 'mistralai': '#model_mistralai_select',
                            'cohere': '#model_cohere_select', 'perplexity': '#model_perplexity_select', 'groq': '#model_groq_select',
                            'chutes': '#model_chutes_select', 'siliconflow': '#model_siliconflow_select', 'minimax': '#model_minimax_select',
                            'electronhub': '#model_electronhub_select', 'nanogpt': '#model_nanogpt_select', 'deepseek': '#model_deepseek_select',
                            'aimlapi': '#model_aimlapi_select', 'xai': '#model_xai_select', 'pollinations': '#model_pollinations_select',
                            'moonshot': '#model_moonshot_select', 'fireworks': '#model_fireworks_select', 'cometapi': '#model_cometapi_select',
                            'custom': '#model_custom_select, #custom_model_id', 'zai': '#model_zai_select', 'workers_ai': '#model_workers_ai_select'
                        };
                        return map[src] || null;
                    };
                    const selector = getActiveModelSelector(apiSource);
                    if (selector) {
                        $(selector).val(vibeSettings.selected_st_model).trigger('change');
                    }
                    console.log('[Vibe Writer] 已临时切换主 API 模型为:', vibeSettings.selected_st_model);
                }
            } catch (err) {
                console.warn('[Vibe Writer] 临时切换模型失败', err);
            }
        }

        // 根据设置分支处理生成请求
        let result = '';

        if (!vibeSettings.sync_with_st_model) {
            // ── 分支 C：自定义 API 直接 fetch（绕过酒馆内置通道）──
            const apiUrl   = (vibeSettings.custom_api_url || '').trim().replace(/\/$/, '');
            const apiKey   = (vibeSettings.custom_api_key || '').trim();
            const apiModel = (vibeSettings.custom_model_name || '').trim();
            if (!apiUrl)   throw new Error('自定义 API 地址未配置，请在插件设置 → 模型管理中填写');
            if (!apiModel) throw new Error('自定义模型名称未配置，请在插件设置 → 模型管理中填写');

            const sysPrompt = vibeSettings.system_prompt || '你是一个专业的文本改写编辑。';
            const payload = {
                model: apiModel,
                stream: false,
                messages: [
                    { role: 'system', content: sysPrompt },
                    { role: 'user',   content: taskContent }
                ]
            };
            const headers = { 'Content-Type': 'application/json' };
            if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

            const resp = await fetch(`${apiUrl}/chat/completions`, {
                method: 'POST',
                headers,
                body: JSON.stringify(payload)
            });
            if (!resp.ok) {
                const errText = await resp.text().catch(() => resp.statusText);
                throw new Error(`自定义 API 请求失败 (${resp.status}): ${errText}`);
            }
            const json = await resp.json();
            result = json?.choices?.[0]?.message?.content || json?.choices?.[0]?.text || '';
            if (!result) throw new Error('自定义 API 返回结果为空');

        } else if (vibeSettings.use_st_preset) {
            // ── 分支 A：使用酒馆预设 (TavernHelper 方案) ──
            let originalPreset = null;
            const targetPreset = vibeSettings.selected_st_preset;

            try {
                if (targetPreset && TavernHelper.getLoadedPresetName() !== targetPreset) {
                    originalPreset = TavernHelper.getPreset('in_use');
                    await TavernHelper.replacePreset('in_use', TavernHelper.getPreset(targetPreset), { render: 'none' });
                }

                result = await TavernHelper.generate({
                    user_input: taskContent,
                    should_silence: true
                });
            } finally {
                if (originalPreset) {
                    await TavernHelper.replacePreset('in_use', originalPreset, { render: 'none' });
                }
            }
        } else {
            // ── 分支 B：绕过预设，使用自带系统提示词 (TavernHelper 方案) ──
            const sysPrompt = vibeSettings.system_prompt || '你是一个专业的文本改写编辑。';
            result = await TavernHelper.generateRaw({
                ordered_prompts: [
                    { role: 'system', content: sysPrompt },
                    { role: 'user', content: taskContent }
                ],
                should_silence: true
            });
        }

        if (!result) {
            throw new Error('生成结果为空');
        }

        let rawResult = (result || '').trim();

        // 正则后处理：按顺序执行所有已启用的正则过滤规则
        if (Array.isArray(vibeSettings.custom_regexes)) {
            for (const rule of vibeSettings.custom_regexes) {
                if (rule.enabled && rule.pattern) {
                    const regex = parseRegexString(rule.pattern);
                    if (regex) {
                        const before = rawResult;
                        rawResult = rawResult.replace(regex, rule.replacement || '');
                        if (rawResult !== before) {
                            console.log('[Vibe Writer] Regex filter applied, removed', before.length - rawResult.length, 'chars');
                        }
                    }
                }
            }
        }

        generatedTextCache = rawResult.trim();

        // 软约束：检查长度并附加警告，但保留完整输出
        let displayed = generatedTextCache;
        let lengthNotice = '';
        if (outMax > 0 && displayed.length > outMax) {
            lengthNotice = `\n\n[字数提示] 实际输出(${displayed.length}字)已超出设定的上限(${outMax}字)。`;
        } else if (outMin > 0 && displayed.length < outMin) {
            lengthNotice = `\n\n[字数提示] 实际输出(${displayed.length}字)未达到设定的下限(${outMin}字)。`;
        }

        const resultLen = displayed.length;
        (pick('vibe-output-count') || modal.find('#vibe-output-count')).text(resultLen);

        outputBox.val(displayed + lengthNotice);
        (pick('vibe-apply-btn') || modal.find('#vibe-apply-btn')).prop("disabled", false);
        toastr.success('改写生成完成');

    } catch (e) {
        console.error(e);
        outputBox.val("Error: " + e.message);
        toastr.error('生成失败: ' + e.message);
    } finally {
        // 恢复原有主 API 模型设置
        if (originalModel && stSettings && apiSource) {
            try {
                const ST = window.SillyTavern?.getContext?.();
                const currentActive = ST?.getChatCompletionModel?.();
                if (currentActive !== originalModel) {
                    const setChatCompletionModel = (sett, src, modelName) => {
                        const map = {
                            'claude': 'claude_model', 'openai': 'openai_model', 'makersuite': 'google_model',
                            'vertexai': 'vertexai_model', 'openrouter': 'openrouter_model', 'ai21': 'ai21_model',
                            'mistralai': 'mistralai_model', 'custom': 'custom_model', 'cohere': 'cohere_model',
                            'perplexity': 'perplexity_model', 'groq': 'groq_model', 'siliconflow': 'siliconflow_model',
                            'minimax': 'minimax_model', 'electronhub': 'electronhub_model', 'chutes': 'chutes_model',
                            'nanogpt': 'nanogpt_model', 'deepseek': 'deepseek_model', 'aimlapi': 'aimlapi_model',
                            'xai': 'xai_model', 'pollinations': 'pollinations_model', 'moonshot': 'moonshot_model',
                            'fireworks': 'fireworks_model', 'cometapi': 'cometapi_model', 'zai': 'zai_model',
                            'workers_ai': 'workers_ai_model'
                        };
                        const key = map[src];
                        if (key) sett[key] = modelName;
                    };
                    setChatCompletionModel(stSettings, apiSource, originalModel);

                    const getActiveModelSelector = (src) => {
                        const map = {
                            'openai': '#model_openai_select', 'claude': '#model_claude_select', 'openrouter': '#model_openrouter_select',
                            'makersuite': '#model_google_select', 'vertexai': '#model_vertexai_select', 'mistralai': '#model_mistralai_select',
                            'cohere': '#model_cohere_select', 'perplexity': '#model_perplexity_select', 'groq': '#model_groq_select',
                            'chutes': '#model_chutes_select', 'siliconflow': '#model_siliconflow_select', 'minimax': '#model_minimax_select',
                            'electronhub': '#model_electronhub_select', 'nanogpt': '#model_nanogpt_select', 'deepseek': '#model_deepseek_select',
                            'aimlapi': '#model_aimlapi_select', 'xai': '#model_xai_select', 'pollinations': '#model_pollinations_select',
                            'moonshot': '#model_moonshot_select', 'fireworks': '#model_fireworks_select', 'cometapi': '#model_cometapi_select',
                            'custom': '#model_custom_select, #custom_model_id', 'zai': '#model_zai_select', 'workers_ai': '#model_workers_ai_select'
                        };
                        return map[src] || null;
                    };
                    const selector = getActiveModelSelector(apiSource);
                    if (selector) {
                        $(selector).val(originalModel).trigger('change');
                    }
                    console.log('[Vibe Writer] 已成功恢复原有主 API 模型为:', originalModel);
                }
            } catch (err) {
                console.warn('[Vibe Writer] 恢复主模型失败', err);
            }
        }

        // 清理 <vibe-edit> 标签
        if (tagInjected && injectedMsgId !== null) {
            try { cleanupVibeEditTags(injectedMsgId); } catch (_) { /* ignore */ }
        }

        // 恢复生成按钮状态
        $('#vibe-gen-btn, #vibe-gen-btn-mobile').each(function () {
            const $btn = $(this);
            const original = $btn.data('vibe-original-html');
            if (original) {
                $btn.html(original);
            }
        });
        $gBtn.removeClass('vibe-gen-loading');
        $('#vibe-gen-btn, #vibe-gen-btn-mobile').prop('disabled', false);
        isGenerating = false;
    }
};

// ---- 清理 <vibe-edit> 标签工具 ----

/**
 * 清理指定楼层中的 <vibe-edit> 标签，还原为原始文本
 * @param {number} msgId - 楼层 ID
 */
const cleanupVibeEditTags = (msgId) => {
    try {
        if (typeof TavernHelper === 'undefined') return;
        const msgs = TavernHelper.getChatMessages(msgId);
        if (!msgs || !msgs.length) return;
        const raw = msgs[0].message;
        const tagRegex = /<vibe-edit>([\s\S]*?)<\/vibe-edit>/g;
        if (!tagRegex.test(raw)) return; // 没有标签就不操作
        const cleaned = raw.replace(/<vibe-edit>([\s\S]*?)<\/vibe-edit>/g, '$1');
        TavernHelper.setChatMessages([{ message_id: msgId, message: cleaned }]);
        console.log('[Vibe Writer] <vibe-edit> 标签已清理, msgId =', msgId);
    } catch (e) {
        console.warn('[Vibe Writer] cleanupVibeEditTags error', e);
    }
};

// ---- 文本清洗 & 双指针索引映射模糊匹配工具 ----

/**
 * 寻找干净选区文本在含 Markdown 格式的原始文本中的物理起止区间
 *
 * 支持剥离:
 *   行内: * _ ~ ` (粗体/斜体/删除线/代码)
 *   行首: - / + 无序列表，1. 2. 有序列表，# 标题，> 引用块
 *
 * @param {string} rawStr   原始带 Markdown 格式的文本
 * @param {string} cleanSel 用户在 UI 中选中的纯文本（浏览器渲染后）
 * @returns {{start: number, end: number} | null}
 */
const findRawRange = (rawStr, cleanSel, leftCtx, rightCtx) => {
    if (!rawStr || !cleanSel) return null;

    const normSel = cleanSel.replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!normSel) return null;

    let normRaw = '';
    const mapping = [];
    let i = 0;
    let atLineStart = true;

    while (i < rawStr.length) {
        const ch = rawStr[i];

        if (ch === '\n' || ch === '\r') {
            if (normRaw.length > 0 && normRaw[normRaw.length - 1] !== ' ') {
                mapping.push(i);
                normRaw += ' ';
            }
            i++;
            if (ch === '\r' && i < rawStr.length && rawStr[i] === '\n') i++;
            atLineStart = true;
            while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++;
            continue;
        }

        if (atLineStart) {
            if (ch === '#') {
                while (i < rawStr.length && rawStr[i] === '#') i++;
                while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++;
                atLineStart = false;
                continue;
            }
            if ((ch === '-' || ch === '+') &&
                (i + 1 >= rawStr.length || /[ \t\n]/.test(rawStr[i + 1]))) {
                i++;
                while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++;
                atLineStart = false;
                continue;
            }
            if (ch === '>' &&
                (i + 1 >= rawStr.length || /[ \t\n]/.test(rawStr[i + 1]))) {
                i++; while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++; continue;
            }
            if (rawStr.startsWith('<option>', i)) {
                i += '<option>'.length;
                if (i < rawStr.length && (rawStr[i] === '\n' || rawStr[i] === '\r')) {
                    if (rawStr[i] === '\r' && i + 1 < rawStr.length && rawStr[i + 1] === '\n') { i += 2; } else { i++; }
                }
                continue;
            }
            if (rawStr.startsWith('</option>', i)) {
                i += '</option>'.length;
                if (i < rawStr.length && (rawStr[i] === '\n' || rawStr[i] === '\r')) {
                    if (rawStr[i] === '\r' && i + 1 < rawStr.length && rawStr[i + 1] === '\n') { i += 2; } else { i++; }
                }
                continue;
            }
            if (/[0-9]/.test(ch)) {
                let j = i;
                while (j < rawStr.length && /[0-9]/.test(rawStr[j])) j++;
                if (j < rawStr.length && rawStr[j] === '.' &&
                    (j + 1 >= rawStr.length || /[ \t]/.test(rawStr[j + 1]))) {
                    i = j + 1;
                    while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++;
                    atLineStart = false;
                    continue;
                }
            }
            atLineStart = false;
        }

        if (/[*_~`]/.test(ch)) { i++; continue; }

        if (ch === ' ' || ch === '\t') {
            if (normRaw.length > 0 && normRaw[normRaw.length - 1] !== ' ') {
                mapping.push(i);
                normRaw += ' ';
            }
            i++;
            while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++;
            continue;
        }

        mapping.push(i);
        normRaw += ch.toLowerCase();
        i++;
        atLineStart = false;
    }

    // ── 收集所有匹配位置，而不是只取第一个 ──
    const candidates = [];
    let searchFrom = 0;
    while (true) {
        const idx = normRaw.indexOf(normSel, searchFrom);
        if (idx === -1) break;
        candidates.push(idx);
        searchFrom = idx + 1; // 允许重叠匹配，避免漏掉相邻的短字符匹配
    }
    if (candidates.length === 0) return null;

    let matchIdx = candidates[0];

    if (candidates.length > 1 && (leftCtx || rightCtx)) {
        // ── 用局部上下文相似度代替全局位置距离来消歧 ──
        // 对每个候选，取其在 normRaw 中前后各30字符作为局部上下文，
        // 与传入的 leftCtx/rightCtx 做最长公共后缀/前缀打分。
        // 这个方法完全不依赖全局字符位置，不受消息中隐藏内容造成的坐标偏移影响。
        const normCtx = (s) => (s || '').replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
        const nLeftCtx  = normCtx(leftCtx).slice(-30);
        const nRightCtx = normCtx(rightCtx).slice(0, 30);

        const commonSuffixLen = (a, b) => {
            let len = 0;
            while (len < a.length && len < b.length && a[a.length - 1 - len] === b[b.length - 1 - len]) len++;
            return len;
        };
        const commonPrefixLen = (a, b) => {
            let len = 0;
            while (len < a.length && len < b.length && a[len] === b[len]) len++;
            return len;
        };

        let bestScore = -1;
        for (const idx of candidates) {
            const candLeft  = normRaw.slice(Math.max(0, idx - 30), idx);
            const candRight = normRaw.slice(idx + normSel.length, idx + normSel.length + 30);
            const score = commonSuffixLen(candLeft, nLeftCtx) + commonPrefixLen(candRight, nRightCtx);
            if (score > bestScore) {
                bestScore = score;
                matchIdx  = idx;
            }
        }
    }

    const normEndIdx = matchIdx + normSel.length;

    // 回溯原始物理边界
    const rawStart = mapping[matchIdx];
    const rawEnd = (normEndIdx < mapping.length) ? mapping[normEndIdx] : rawStr.length;

    if (rawStart === undefined || rawEnd === undefined) return null;
    return { start: rawStart, end: rawEnd };
};

// 兼容旧接口：统一复用 findRawRange 源码逻辑
const normalize = (text) => {
    if (!text) return '';
    return text.replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim();
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * 在 applyChanges 回退失败时使用：利用 findRawRange 查找匹配区间并执行替换
 * @param {string} originalMessage 带 Markdown 的原始消息
 * @param {string} selectedText   用户选中的纯文本
 * @param {string} editedText     改写后的新文本
 * @returns {string | null}        替换后的完整消息，匹配失败则返回 null
 */
const fuzzyFindAndReplace = (originalMessage, selectedText, editedText) => {
    // 策略 1: 直接匹配（保留，应对原文本本来就不含 Markdown 的情况）
    if (originalMessage.includes(selectedText)) {
        console.log('[Vibe Writer] 回退-策略 1 命中: 直接匹配');
        return originalMessage.replace(selectedText, editedText);
    }
    // 策略 2: 复用 findRawRange 双指针索引映射算法进行精准定位
    const range = findRawRange(originalMessage, selectedText);
    if (range && range.start < range.end) {
        console.log('[Vibe Writer] 回退-策略 2 命中: findRawRange 匹配到物理区间', range);
        return originalMessage.substring(0, range.start) + editedText + originalMessage.substring(range.end);
    }
    return null;
};

// ================= 核心：文本替换逻辑 (标签注入策略) =================

const applyChanges = async (modal) => {
    const editedText = (modal.find('#vibe-diff-view').val() || modal.find('#vibe-diff-view-mobile').val() || '').trim();
    if (!targetMesId) return alert('目标消息 ID 丢失，请重新选取文本。');

    if (vibeSettings.confirm_before_apply) {
        const confirmed = confirm('确定要应用这次改写结果吗？此操作会直接替换原文，无法撤销。');
        if (!confirmed) return;
    }


    try {

        if (typeof TavernHelper === 'undefined') {
            return alert("依赖错误：未找到 TavernHelper");
        }

        const msgIdNum = parseInt(targetMesId, 10);
        const messages = TavernHelper.getChatMessages(msgIdNum);
        if (!messages || !messages.length) {
            throw new Error('无法获取目标楼层消息');
        }

        const originalMessage = messages[0].message;
        let replacedText = null;

        // ===== 主策略：通过 <vibe-edit> 标签精确定位 =====
        const tagRegex = /<vibe-edit>[\s\S]*?<\/vibe-edit>/;
        if (tagRegex.test(originalMessage)) {
            console.log('[Vibe Writer] 检测到 <vibe-edit> 标签，使用标签替换策略');
            replacedText = originalMessage.replace(tagRegex, editedText);
        }

        // ===== 回退策略：标签不存在时使用模糊匹配 =====
        if (replacedText === null) {
            console.warn('[Vibe Writer] 未检测到 <vibe-edit> 标签，尝试模糊匹配回退');
            replacedText = fuzzyFindAndReplace(originalMessage, selectedText, editedText);
        }

        // ===== 兜底方案 =====
        if (replacedText === null || replacedText === originalMessage) {
            const choice = confirm(
                '未找到匹配的原文片段（可能是 Markdown 渲染差异导致）。\n\n' +
                '点击 [确定] → 将改写结果追加到该消息末尾\n' +
                '点击 [取消] → 复制改写结果到剪贴板，手动替换'
            );
            if (choice) {
                // 先清理可能残留的标签
                const cleanBase = originalMessage.replace(/<vibe-edit>[\s\S]*?<\/vibe-edit>/g, selectedText || '');
                const appendedText = cleanBase + '\n\n---\n[Vibe Writer 改写结果]\n' + editedText;
                await TavernHelper.setChatMessages([{ message_id: msgIdNum, message: appendedText }]);
                console.log('[Vibe Writer] 兜底方案: 已追加到消息末尾');
            } else {
                try {
                    await navigator.clipboard.writeText(editedText);
                    toastr.info('改写结果已复制到剪贴板');
                } catch (clipErr) {
                    prompt('自动复制失败，请手动复制以下内容：', editedText);
                }
                // 清理标签后返回
                cleanupVibeEditTags(msgIdNum);
                return;
            }
        } else {
            // 匹配成功，确保结果中不残留标签
            replacedText = replacedText.replace(/<vibe-edit>[\s\S]*?<\/vibe-edit>/g, '');
            await TavernHelper.setChatMessages([{ message_id: msgIdNum, message: replacedText }]);
        }

        // 清理状态 & 关闭模态
        generatedTextCache = '';
        modal.removeClass('active');
        modal.find('#vibe-diff-view, #vibe-diff-view-mobile').val('');
        modal.find('#vibe-apply-btn, #vibe-apply-btn-mobile').prop('disabled', true);
        console.log('[Vibe Writer] 替换成功');
        toastr.success('已成功应用改写结果');

    } catch (e) {
        console.error('[Vibe Writer] applyChanges error', e);
        alert('替换失败: ' + e.message);
        // 出错时也清理标签
        try {
            const msgIdNum = parseInt(targetMesId, 10);
            if (!isNaN(msgIdNum)) cleanupVibeEditTags(msgIdNum);
        } catch (_) { /* ignore */ }
    }
};

// ================= 扩展设置管理 =================

const defaultSettings = {
    use_st_preset: false,
    selected_st_preset: '',
    system_prompt: '你是一个专业的文本改写编辑。',
    custom_regexes: [
        {
            enabled: true,
            pattern: '/<think>[\\s\\S]*?<\\/think>\\n*/gi',
            replacement: ''
        }
    ],
    // ---- 模型管理 ----
    sync_with_st_model: true,       // true = 跟随酒馆主 API；false = 使用自定义 API
    selected_st_model: '',           // 主 API 模式下选中的模型名
    custom_api_url: '',              // 自定义 API 地址 (e.g. https://api.openai.com/v1)
    custom_api_key: '',              // 自定义 API Key
    custom_model_name: '',           // 自定义模型名称
    custom_config_id: 'new',         // 当前选中的自定义配置 ID
    saved_custom_configs: [],         // 存储多个自定义配置的数组
    confirm_before_apply: false       // 应用前二次确认，防止手滑误触
};

let vibeSettings = { ...defaultSettings };

// 从酒馆 extensionSettings 读取设置
const getSettings = () => {
    try {
        const ctx = window.SillyTavern?.getContext?.();
        if (ctx && ctx.extensionSettings) {
            if (!ctx.extensionSettings['vibe-writer']) {
                ctx.extensionSettings['vibe-writer'] = JSON.parse(JSON.stringify(defaultSettings));
            }
            vibeSettings = ctx.extensionSettings['vibe-writer'];
        }
    } catch (e) {
        console.warn('[Vibe Writer] getSettings fallback to defaults', e);
        vibeSettings = { ...defaultSettings };
    }
    // 确保 核心数组 存在
    if (!Array.isArray(vibeSettings.custom_regexes)) {
        vibeSettings.custom_regexes = JSON.parse(JSON.stringify(defaultSettings.custom_regexes));
    }
    if (!Array.isArray(vibeSettings.saved_custom_configs)) {
        vibeSettings.saved_custom_configs = [];
    }
    if (!vibeSettings.custom_config_id) {
        vibeSettings.custom_config_id = 'new';
    }
    return vibeSettings;
};

// 保存设置到酒馆
const saveSettings = () => {
    try {
        const ctx = window.SillyTavern?.getContext?.();
        if (ctx && ctx.extensionSettings) {
            ctx.extensionSettings['vibe-writer'] = vibeSettings;
            if (typeof ctx.saveSettingsDebounced === 'function') {
                ctx.saveSettingsDebounced();
            }
        }
    } catch (e) {
        console.warn('[Vibe Writer] saveSettings error', e);
    }
};

// 填充酒馆预设下拉列表
const populatePresetSelector = () => {
    const $select = $('#vibe_st_preset_select, #vibe_st_preset_select_modal, #vibe_st_preset_select_modal_mobile');
    $select.empty();
    $select.append('<option value="">-- 请选择预设 --</option>');
    try {
        const ctx = window.SillyTavern?.getContext?.();
        if (ctx) {
            // 尝试通过 getPresetManager 获取预设列表
            const pm = ctx.getPresetManager?.();
            if (pm && typeof pm.getAllPresets === 'function') {
                const presets = pm.getAllPresets();
                if (Array.isArray(presets)) {
                    presets.forEach(p => {
                        const name = typeof p === 'string' ? p : (p.name || p.id || '');
                        if (name) $select.append(`<option value="${name}">${name}</option>`);
                    });
                }
            }
        }
    } catch (e) {
        console.warn('[Vibe Writer] populatePresetSelector error', e);
    }
    if (vibeSettings.selected_st_preset) {
        $select.val(vibeSettings.selected_st_preset);
    }
};

// 模型选择器已彻底移除，始终跟随酒馆当前模型

// 初始化扩展设置面板
const initExtensionSettings = async () => {
    // 注入设置面板 HTML 到酒馆扩展面板
    const settingsHtml = `
    <div class="vibe-writer-settings">
        <div id="vibe-writer-settings-drawer" class="inline-drawer">
            <div id="vibe-settings-drawer-toggle" class="inline-drawer-header inline-drawer-toggle">
                <b>Vibe Writer</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div id="vibe-settings-drawer-content" class="inline-drawer-content" style="display:none;">

                <!-- 全局配置导入/导出 -->
                <div class="setting_item">
                    <div class="settings_label">
                        <i class="fa-solid fa-sliders"></i> 全局配置
                    </div>
                    <div style="display:flex; gap:8px; width:100%;">
                        <div id="vibe_config_import" class="menu_button" style="flex:1; display:flex; justify-content:center; align-items:center; gap:5px; white-space:nowrap; padding: 5px 0;">
                            <i class="fa-solid fa-file-import"></i> 导入配置
                        </div>
                        <div id="vibe_config_export" class="menu_button" style="flex:1; display:flex; justify-content:center; align-items:center; gap:5px; white-space:nowrap; padding: 5px 0;">
                            <i class="fa-solid fa-file-export"></i> 导出配置
                        </div>
                    </div>
                </div>

                <!-- 预设管理 -->
                <div class="setting_item">
                    <div class="settings_label">
                        <i class="fa-solid fa-gears"></i> 预设管理
                    </div>
                    <label class="checkbox_label" style="margin-bottom:6px;">
                        <input type="checkbox" id="vibe_use_st_preset">
                        <span>启用酒馆预设进行改写</span>
                    </label>
                    <div style="display:flex; gap:5px; align-items:center;">
                        <select id="vibe_st_preset_select" class="text_pole" style="flex:1;" disabled>
                            <option value="">-- 请选择预设 --</option>
                        </select>
                        <div id="vibe_refresh_presets" class="menu_button menu_button_icon" title="刷新预设列表">
                            <i class="fa-solid fa-arrows-rotate"></i>
                        </div>
                    </div>
                    <small class="vibe-hint">勾选后将使用酒馆预设的系统提示词和参数进行改写</small>
                </div>

                <!-- 系统提示词 (仅 use_st_preset=false 时显示) -->
                <div class="setting_item" id="vibe_sysprompt_section">
                    <div class="settings_label">
                        <i class="fa-solid fa-scroll"></i> 系统提示词
                    </div>
                    <textarea id="vibe_system_prompt" class="text_pole textarea_compact" rows="4"></textarea>
                </div>

                <!-- 输出正则过滤 (多规则) -->
                <div class="setting_item">
                    <div class="settings_label">
                        <i class="fa-solid fa-filter"></i> 输出正则过滤
                    </div>
                    <small class="vibe-hint" style="display:block;margin-bottom:6px;">对生成结果按顺序执行所有已启用的正则替换，可用于剥离 &lt;think&gt; 思维链等内容</small>
                    <div id="vibe_regex_list_container"></div>
                    <div id="vibe_add_regex_btn" class="menu_button" style="margin-top:6px; display:flex; justify-content:center; align-items:center; gap:5px; white-space:nowrap; padding: 5px 0; width:100% !important;"><i class="fa-solid fa-plus"></i> 新建正则过滤</div>
                </div>

                <!-- 模型管理 -->
                <div class="setting_item" id="vibe_model_management_section">
                    <div class="settings_label">
                        <i class="fa-solid fa-microchip"></i> 模型管理
                    </div>

                    <!-- 模式切换开关 -->
                    <label class="checkbox_label" style="margin-bottom:10px;">
                        <input type="checkbox" id="vibe_sync_with_st_model" checked>
                        <span>跟随酒馆主 API 模型</span>
                    </label>

                    <!-- Sync 模式：刷新主 API 模型列表 -->
                    <div id="vibe_sync_model_section">
                        <div style="display:flex; gap:5px; align-items:center; margin-bottom:4px;">
                            <select id="vibe_st_model_select" class="text_pole" style="flex:1;">
                                <option value="">—— 点击刷新加载模型列表 ——</option>
                            </select>
                            <div id="vibe_refresh_models" class="menu_button menu_button_icon" title="刷新模型列表" style="flex-shrink:0;">
                                <i class="fa-solid fa-arrows-rotate"></i>
                            </div>
                        </div>
                        <small class="vibe-hint">刷新后这里会列出当前酒馆主 API 可用的全部模型</small>
                    </div>

                    <!-- Custom 模式：自定义输入表单 -->
                    <div id="vibe_custom_api_section" style="display:none; margin-top:8px;">
                        <div style="display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid rgba(255,200,100,0.3);border-radius:8px;background:rgba(255,180,50,0.05);">
                            <div>
                                <label style="font-size:0.85em;opacity:0.8;margin-bottom:3px;display:block;">
                                    <i class="fa-solid fa-list"></i> 选择自定义配置
                                </label>
                                <select id="vibe_custom_config_select" class="text_pole" style="width:100%;">
                                    <option value="new">—— 新建自定义配置 ——</option>
                                </select>
                            </div>
                            <div>
                                <label style="font-size:0.85em;opacity:0.8;margin-bottom:3px;display:block;">
                                    <i class="fa-solid fa-signature"></i> 配置别名
                                </label>
                                <input type="text" id="vibe_custom_config_name" class="text_pole"
                                    placeholder="例如：Gemini中转站"
                                    style="width:100%;">
                            </div>
                            <div>
                                <label style="font-size:0.85em;opacity:0.8;margin-bottom:3px;display:block;">
                                    <i class="fa-solid fa-globe"></i> API 地址
                                </label>
                                <input type="text" id="vibe_custom_api_url" class="text_pole"
                                    placeholder="https://api.openai.com/v1"
                                    style="width:100%;">
                            </div>
                            <div>
                                <label style="font-size:0.85em;opacity:0.8;margin-bottom:3px;display:block;">
                                    <i class="fa-solid fa-key"></i> API Key
                                </label>
                                <input type="password" id="vibe_custom_api_key" class="text_pole"
                                    placeholder="sk-..."
                                    style="width:100%;">
                            </div>
                            <div>
                                <label style="font-size:0.85em;opacity:0.8;margin-bottom:3px;display:block;">
                                    <i class="fa-solid fa-robot"></i> 模型名称
                                </label>
                                <input type="text" id="vibe_custom_model_name" class="text_pole"
                                    placeholder="gpt-4o"
                                    style="width:100%;">
                            </div>
                            <div style="display:flex; gap:8px; margin-top:4px; width:100%;">
                                <div id="vibe_save_custom_api" class="menu_button" style="flex:1; display:flex; justify-content:center; align-items:center; gap:6px; padding:6px 0; width:100% !important;">
                                    <i class="fa-solid fa-floppy-disk"></i> 保存配置
                                </div>
                                <div id="vibe_delete_custom_api" class="menu_button" style="flex:1; display:flex; justify-content:center; align-items:center; gap:6px; padding:6px 0; width:100% !important; background-color: rgba(255, 50, 50, 0.2); border-color: rgba(255, 50, 50, 0.4);">
                                    <i class="fa-solid fa-trash"></i> 删除配置
                                </div>
                            </div>
                        </div>
                        <small class="vibe-hint" style="margin-top:4px;display:block;">自定义 API 将直接绕过酒馆内置通道，使用 OpenAI 兼容格式发起请求</small>
                    </div>
                </div>

                <!-- 二次确认 -->
                <div class="setting_item">
                    <div class="settings_label">
                        <i class="fa-solid fa-shield-halved"></i> 操作保护
                    </div>
                    <label class="checkbox_label">
                        <input type="checkbox" id="vibe_confirm_before_apply">
                        <span>开启二次确认（防止手滑误触"应用"）</span>
                    </label>
                </div>

            </div>
        </div>
    </div>
    `;

    // 注入逻辑
    const $extensionsPanel = $('#extensions_settings2');
    if ($extensionsPanel.length && !$extensionsPanel.find('.vibe-writer-settings').length) {
        $extensionsPanel.append(settingsHtml);
    } else {
        const $altPanel = $('#extensions_settings');
        if ($altPanel.length && !$altPanel.find('.vibe-writer-settings').length) {
            $altPanel.append(settingsHtml);
        }
    }

    // 从酒馆 extensionSettings 加载设置
    getSettings();

    // 填充下拉列表
    populatePresetSelector();

    // 绑定设置面板事件
    bindSettingsEvents();

    // 同步 UI
    syncSettingsUI();

    // 监听酒馆 API 变更或状态变更以刷新列表
    try {
        const ctx = window.SillyTavern?.getContext?.();
        const evSource = ctx?.eventSource || window.eventSource;
        const evTypes = ctx?.eventTypes || window.event_types;

        if (evSource && evTypes) {
            evSource.on(evTypes.MAIN_API_CHANGED, () => {
                populatePresetSelector();
                syncSTModels();
            });
            if (evTypes.CHATCOMPLETION_SOURCE_CHANGED) {
                evSource.on(evTypes.CHATCOMPLETION_SOURCE_CHANGED, () => {
                    syncSTModels();
                });
            }
            if (evTypes.CHATCOMPLETION_MODEL_CHANGED) {
                evSource.on(evTypes.CHATCOMPLETION_MODEL_CHANGED, () => {
                    syncSTModels();
                });
            }
            if (evTypes.ONLINE_STATUS_CHANGED) {
                evSource.on(evTypes.ONLINE_STATUS_CHANGED, () => {
                    syncSTModels();
                });
            }
        }
    } catch (e) { /* ignore */ }

    console.log('[Vibe Writer] Settings initialized');
};

// 渲染正则规则列表
const renderVibeRegexList = () => {
    const containers = [
        '#vibe_regex_list_container',
        '#vibe_regex_list_container_modal',
        '#vibe_regex_list_container_modal_mobile'
    ];
    containers.forEach(selector => {
        const $container = $(selector);
        if (!$container.length) return;
        $container.empty();
        if (!Array.isArray(vibeSettings.custom_regexes)) {
            vibeSettings.custom_regexes = [];
        }
        vibeSettings.custom_regexes.forEach((rule, index) => {
            const itemHtml = `
                <div class="vibe-regex-item" style="display:flex;flex-direction:column;gap:4px;padding:8px;margin-bottom:6px;border:1px solid var(--smart-theme-border-color);border-radius:6px;text-align:left;">
                    <div style="display:flex;align-items:center;gap:8px;">
                        <label class="checkbox_label" style="font-weight:normal;flex-shrink:0;display:flex;align-items:center;gap:4px;cursor:pointer;">
                            <input type="checkbox" class="vibe-regex-enable" data-index="${index}" ${rule.enabled ? 'checked' : ''}>
                            <span style="font-size:0.85em;">启用</span>
                        </label>
                        <span style="font-size:0.8em;opacity:0.5;">#${index + 1}</span>
                        <div class="menu_button menu_button_icon vibe-regex-delete" data-index="${index}" title="删除此规则" style="margin-left:auto;flex-shrink:0;cursor:pointer;padding:2px 6px;border:1px solid var(--smart-theme-border-color);border-radius:4px;background:rgba(255,255,255,0.05);">
                            <i class="fa-solid fa-trash"></i>
                        </div>
                    </div>
                    <div>
                        <label style="font-size:0.85em;opacity:0.7;display:block;margin-bottom:2px;">正则表达式 (含 /pattern/flags)</label>
                        <input type="text" class="text_pole vibe-regex-pattern" data-index="${index}" value="${rule.pattern ? rule.pattern.replace(/"/g, '&quot;') : ''}" placeholder="/<think>[\\s\\S]*?<\\/think>\\n*/gi" style="width:100%;padding:4px;border-radius:4px;background:rgba(0,0,0,0.2);color:var(--smart-theme-body-color);border:1px solid var(--smart-theme-border-color);box-sizing:border-box;">
                    </div>
                    <div>
                        <label style="font-size:0.85em;opacity:0.7;display:block;margin-bottom:2px;">替换为</label>
                        <input type="text" class="text_pole vibe-regex-replacement" data-index="${index}" value="${rule.replacement ? rule.replacement.replace(/"/g, '&quot;') : ''}" placeholder="留空表示删除匹配内容" style="width:100%;padding:4px;border-radius:4px;background:rgba(0,0,0,0.2);color:var(--smart-theme-body-color);border:1px solid var(--smart-theme-border-color);box-sizing:border-box;">
                    </div>
                </div>
            `;
            $container.append(itemHtml);
        });
    });
};

// 同步设置 UI
const syncSettingsUI = () => {
    const updateVal = (selectorBase, value) => {
        $(`#${selectorBase}, #${selectorBase}_modal, #${selectorBase}_modal_mobile`).val(value);
    };
    const updateProp = (selectorBase, propName, value) => {
        $(`#${selectorBase}, #${selectorBase}_modal, #${selectorBase}_modal_mobile`).prop(propName, value);
    };
    const updateToggle = (selectorBase, value) => {
        $(`#${selectorBase}, #${selectorBase}_modal, #${selectorBase}_modal_mobile`).toggle(value);
    };
    const updateCss = (selectorBase, propName, value) => {
        $(`#${selectorBase}, #${selectorBase}_modal, #${selectorBase}_modal_mobile`).css(propName, value);
    };

    // 预设开关
    const usePreset = !!vibeSettings.use_st_preset;
    updateProp('vibe_use_st_preset', 'checked', usePreset);
    updateProp('vibe_st_preset_select', 'disabled', !usePreset);

    if (vibeSettings.selected_st_preset) {
        updateVal('vibe_st_preset_select', vibeSettings.selected_st_preset);
    }

    // 系统提示词
    updateCss('vibe_sysprompt_section', 'display', usePreset ? 'none' : '');
    updateVal('vibe_system_prompt', vibeSettings.system_prompt || '');

    // 正则列表
    renderVibeRegexList();

    // 模型管理模式切换
    const syncMode = vibeSettings.sync_with_st_model !== false; // default true
    updateProp('vibe_sync_with_st_model', 'checked', syncMode);
    updateToggle('vibe_sync_model_section', syncMode);
    updateToggle('vibe_custom_api_section', !syncMode);
    updateProp('vibe_confirm_before_apply', 'checked', !!vibeSettings.confirm_before_apply);

    // 1. 同步主 API 模型列表
    syncSTModels();

    // 2. 同步自定义 API 列表及表单
    const configSelectors = [
        '#vibe_custom_config_select',
        '#vibe_custom_config_select_modal',
        '#vibe_custom_config_select_modal_mobile'
    ];
    configSelectors.forEach(sel => {
        const $configSelect = $(sel);
        if ($configSelect.length) {
            $configSelect.empty().append('<option value="new">—— 新建自定义配置 ——</option>');
            if (Array.isArray(vibeSettings.saved_custom_configs)) {
                vibeSettings.saved_custom_configs.forEach(cfg => {
                    if (cfg && cfg.id) {
                        $configSelect.append(`<option value="${cfg.id}">${cfg.name || cfg.url || cfg.id}</option>`);
                    }
                });
            }
            $configSelect.val(vibeSettings.custom_config_id || 'new');
        }
    });

    const curId = vibeSettings.custom_config_id || 'new';
    if (curId === 'new') {
        updateVal('vibe_custom_config_name', '');
        updateVal('vibe_custom_api_url', '');
        updateVal('vibe_custom_api_key', '');
        updateVal('vibe_custom_model_name', '');
        
        $(`#vibe_delete_custom_api, #vibe_delete_custom_api_modal, #vibe_delete_custom_api_modal_mobile`)
            .addClass('disabled').prop('disabled', true).css('opacity', 0.5);
    } else {
        const cfg = vibeSettings.saved_custom_configs.find(c => c.id === curId);
        if (cfg) {
            updateVal('vibe_custom_config_name', cfg.name || '');
            updateVal('vibe_custom_api_url', cfg.url || '');
            updateVal('vibe_custom_api_key', cfg.key || '');
            updateVal('vibe_custom_model_name', cfg.model || '');
            
            $(`#vibe_delete_custom_api, #vibe_delete_custom_api_modal, #vibe_delete_custom_api_modal_mobile`)
                .removeClass('disabled').prop('disabled', false).css('opacity', 1.0);
        }
    }
};

// 获取并同步酒馆当前的 model 列表
const syncSTModels = () => {
    try {
        const ST = window.SillyTavern?.getContext?.();
        const source = ST?.chatCompletionSettings?.chat_completion_source;
        if (!source) return;

        const getActiveModelSelector = (src) => {
            const map = {
                'openai': '#model_openai_select',
                'claude': '#model_claude_select',
                'openrouter': '#model_openrouter_select',
                'makersuite': '#model_google_select',
                'vertexai': '#model_vertexai_select',
                'mistralai': '#model_mistralai_select',
                'cohere': '#model_cohere_select',
                'perplexity': '#model_perplexity_select',
                'groq': '#model_groq_select',
                'chutes': '#model_chutes_select',
                'siliconflow': '#model_siliconflow_select',
                'minimax': '#model_minimax_select',
                'electronhub': '#model_electronhub_select',
                'nanogpt': '#model_nanogpt_select',
                'deepseek': '#model_deepseek_select',
                'aimlapi': '#model_aimlapi_select',
                'xai': '#model_xai_select',
                'pollinations': '#model_pollinations_select',
                'moonshot': '#model_moonshot_select',
                'fireworks': '#model_fireworks_select',
                'cometapi': '#model_cometapi_select',
                'custom': '#model_custom_select, #custom_model_id',
                'zai': '#model_zai_select',
                'workers_ai': '#model_workers_ai_select'
            };
            return map[src] || null;
        };

        const selector = getActiveModelSelector(source);
        const $selects = $('#vibe_st_model_select, #vibe_st_model_select_modal, #vibe_st_model_select_modal_mobile');
        if (!$selects.length) return;

        $selects.empty();
        let optionsCount = 0;

        if (selector) {
            $(selector).find('option').each(function() {
                const val = $(this).val();
                const text = $(this).text();
                if (val) {
                    $selects.append(`<option value="${val}">${text}</option>`);
                    optionsCount++;
                }
            });
        }

        if (optionsCount > 0) {
            if (vibeSettings.selected_st_model && $selects.first().find(`option[value="${vibeSettings.selected_st_model}"]`).length) {
                $selects.val(vibeSettings.selected_st_model);
            } else {
                const activeModel = ST?.getChatCompletionModel?.();
                if (activeModel && $selects.first().find(`option[value="${activeModel}"]`).length) {
                    $selects.val(activeModel);
                    vibeSettings.selected_st_model = activeModel;
                    saveSettings();
                } else {
                    vibeSettings.selected_st_model = $selects.first().val();
                    saveSettings();
                }
            }
        } else {
            $selects.append('<option value="">—— 点击右侧刷新加载模型 ——</option>');
            if (vibeSettings.selected_st_model) {
                $selects.append(`<option value="${vibeSettings.selected_st_model}" selected>${vibeSettings.selected_st_model} (已保存)</option>`);
            }
        }
    } catch (e) {
        console.warn('[Vibe Writer] syncSTModels error', e);
    }
};

// 绑定设置面板事件
const bindSettingsEvents = () => {
    // 全局配置导入
    $(document).on('click', '#vibe_config_import, #vibe_config_import_modal, #vibe_config_import_modal_mobile', function () {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
                const text = await file.text();
                const imported = JSON.parse(text);
                // 合并到 extensionSettings
                Object.assign(vibeSettings, imported);
                saveSettings();
                populatePresetSelector();
                syncSettingsUI();
                toastr.success('配置导入成功');
            } catch (err) {
                toastr.error('导入失败: ' + err.message);
            }
        };
        input.click();
    });

    // 全局配置导出
    $(document).on('click', '#vibe_config_export, #vibe_config_export_modal, #vibe_config_export_modal_mobile', function () {
        const blob = new Blob([JSON.stringify(vibeSettings, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vibe-writer-config-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toastr.success('配置已导出');
    });

    // 启用酒馆预设 开关
    $(document).on('change', '#vibe_use_st_preset, #vibe_use_st_preset_modal, #vibe_use_st_preset_modal_mobile', function () {
        vibeSettings.use_st_preset = $(this).prop('checked');
        saveSettings();
        syncSettingsUI();
    });

    // 酒馆预设选择
    $(document).on('change', '#vibe_st_preset_select, #vibe_st_preset_select_modal, #vibe_st_preset_select_modal_mobile', function () {
        vibeSettings.selected_st_preset = $(this).val();
        saveSettings();
        syncSettingsUI();
    });

    // System Prompt 编辑
    $(document).on('input', '#vibe_system_prompt, #vibe_system_prompt_modal, #vibe_system_prompt_modal_mobile', function () {
        vibeSettings.system_prompt = $(this).val();
        saveSettings();
        // 仅同步 value 避免重新 focus
        $('[id^="vibe_system_prompt"]').not(this).val($(this).val());
    });

    // 正则过滤设置 (多规则 - 事件委托)
    $(document).on('click', '#vibe_add_regex_btn, #vibe_add_regex_btn_modal, #vibe_add_regex_btn_modal_mobile', function () {
        if (!Array.isArray(vibeSettings.custom_regexes)) {
            vibeSettings.custom_regexes = [];
        }
        vibeSettings.custom_regexes.push({ enabled: true, pattern: '', replacement: '' });
        saveSettings();
        syncSettingsUI();
    });
    $(document).on('change', '.vibe-regex-enable', function () {
        const index = $(this).data('index');
        if (vibeSettings.custom_regexes[index] !== undefined) {
            vibeSettings.custom_regexes[index].enabled = $(this).prop('checked');
            saveSettings();
            syncSettingsUI();
        }
    });
    $(document).on('input', '.vibe-regex-pattern', function () {
        const index = $(this).data('index');
        const val = $(this).val();
        if (vibeSettings.custom_regexes[index] !== undefined) {
            vibeSettings.custom_regexes[index].pattern = val;
            saveSettings();
            $(`.vibe-regex-pattern[data-index="${index}"]`).not(this).val(val);
        }
    });
    $(document).on('input', '.vibe-regex-replacement', function () {
        const index = $(this).data('index');
        const val = $(this).val();
        if (vibeSettings.custom_regexes[index] !== undefined) {
            vibeSettings.custom_regexes[index].replacement = val;
            saveSettings();
            $(`.vibe-regex-replacement[data-index="${index}"]`).not(this).val(val);
        }
    });
    $(document).on('click', '.vibe-regex-delete', function () {
        const index = $(this).data('index');
        if (vibeSettings.custom_regexes[index] !== undefined) {
            vibeSettings.custom_regexes.splice(index, 1);
            saveSettings();
            syncSettingsUI();
        }
    });

    // 手动刷新预设列表
    $(document).on('click', '#vibe_refresh_presets, #vibe_refresh_presets_modal, #vibe_refresh_presets_modal_mobile', function () {
        populatePresetSelector();
        syncSettingsUI();
        toastr.success('预设列表已刷新');
    });

    // ── 模型管理事件 ──

    // 切换跟随主API / 自定义API 模式
    $(document).on('change', '#vibe_sync_with_st_model, #vibe_sync_with_st_model_modal, #vibe_sync_with_st_model_modal_mobile', function () {
        const checked = $(this).prop('checked');
        vibeSettings.sync_with_st_model = checked;
        saveSettings();
        syncSettingsUI();
        if (checked) {
            syncSTModels();
        }
    });

    // 应用前二次确认开关
    $(document).on('change', '#vibe_confirm_before_apply, #vibe_confirm_before_apply_modal, #vibe_confirm_before_apply_modal_mobile', function () {
        vibeSettings.confirm_before_apply = $(this).prop('checked');
        saveSettings();
        syncSettingsUI();
    });

    // 刷新主API模型列表
    $(document).on('click', '#vibe_refresh_models, #vibe_refresh_models_modal, #vibe_refresh_models_modal_mobile', async function () {
        const $allBtns = $('#vibe_refresh_models, #vibe_refresh_models_modal, #vibe_refresh_models_modal_mobile');
        const $allIcons = $allBtns.find('i');
        $allIcons.addClass('fa-spin');
        $allBtns.prop('disabled', true);

        try {
            const ST = window.SillyTavern?.getContext?.();
            if (!ST) throw new Error('无法连接到酒馆全局上下文');

            const oai = ST.chatCompletionSettings || {};
            const source = oai.chat_completion_source;
            if (!source) throw new Error('酒馆当前未选择任何 API 来源');

            const payload = {
                reverse_proxy: oai.reverse_proxy,
                proxy_password: oai.proxy_password,
                chat_completion_source: source,
            };
            if (source === 'custom') {
                payload.custom_url = oai.custom_url;
                payload.custom_include_headers = oai.custom_include_headers;
            }
            if (source === 'azure_openai') {
                payload.azure_base_url = oai.azure_base_url;
                payload.azure_deployment_name = oai.azure_deployment_name;
                payload.azure_api_version = oai.azure_api_version;
            }
            if (source === 'siliconflow') {
                payload.siliconflow_endpoint = oai.siliconflow_endpoint;
            }
            if (source === 'minimax') {
                payload.minimax_endpoint = oai.minimax_endpoint;
            }
            if (source === 'workers_ai') {
                payload.workers_ai_account_id = oai.workers_ai_account_id;
            }

            const response = await fetch('/api/backends/chat-completions/status', {
                method: 'POST',
                headers: ST.getRequestHeaders?.() || { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                cache: 'no-cache',
            });

            if (!response.ok) {
                throw new Error(`酒馆后端接口返回错误 (${response.status})`);
            }

            await new Promise(r => setTimeout(r, 150));
            syncSTModels();

            const $select = $('#vibe_st_model_select');
            const options = $select.find('option').filter(function() { return $(this).val(); });
            if (options.length > 0) {
                toastr.success(`已成功同步并加载 ${options.length} 个模型！`);
            } else {
                toastr.warning('连接成功，但主 API 未返回任何可用模型。');
            }
        } catch (e) {
            console.error('[Vibe Writer] refresh models error', e);
            toastr.error('刷新失败: ' + e.message);
            syncSTModels();
        } finally {
            $allIcons.removeClass('fa-spin');
            $allBtns.prop('disabled', false);
        }
    });

    // 选中主API模型
    $(document).on('change', '#vibe_st_model_select, #vibe_st_model_select_modal, #vibe_st_model_select_modal_mobile', function () {
        vibeSettings.selected_st_model = $(this).val();
        saveSettings();
        syncSettingsUI();
    });

    // 选择不同的自定义 API 配置
    $(document).on('change', '#vibe_custom_config_select, #vibe_custom_config_select_modal, #vibe_custom_config_select_modal_mobile', function () {
        const val = $(this).val();
        vibeSettings.custom_config_id = val;
        if (val !== 'new' && Array.isArray(vibeSettings.saved_custom_configs)) {
            const cfg = vibeSettings.saved_custom_configs.find(c => c.id === val);
            if (cfg) {
                vibeSettings.custom_api_url = cfg.url || '';
                vibeSettings.custom_api_key = cfg.key || '';
                vibeSettings.custom_model_name = cfg.model || '';
            }
        } else {
            vibeSettings.custom_api_url = '';
            vibeSettings.custom_api_key = '';
            vibeSettings.custom_model_name = '';
        }
        saveSettings();
        syncSettingsUI();
    });

    // 实时同步所有自定义配置输入项的值
    $(document).on('input', '[id^="vibe_custom_config_name"]', function() {
        const val = $(this).val();
        $('[id^="vibe_custom_config_name"]').not(this).val(val);
    });
    $(document).on('input', '[id^="vibe_custom_api_url"]', function() {
        const val = $(this).val();
        $('[id^="vibe_custom_api_url"]').not(this).val(val);
    });
    $(document).on('input', '[id^="vibe_custom_api_key"]', function() {
        const val = $(this).val();
        $('[id^="vibe_custom_api_key"]').not(this).val(val);
    });
    $(document).on('input', '[id^="vibe_custom_model_name"]', function() {
        const val = $(this).val();
        $('[id^="vibe_custom_model_name"]').not(this).val(val);
    });

    // 保存自定义API配置 (增/改)
    $(document).on('click', '#vibe_save_custom_api, #vibe_save_custom_api_modal, #vibe_save_custom_api_modal_mobile', function () {
        // 由于上面绑定了实时同步，我们直接获取原始侧边栏的值即可
        const name = $('#vibe_custom_config_name').val().trim();
        const url = $('#vibe_custom_api_url').val().trim();
        const key = $('#vibe_custom_api_key').val().trim();
        const model = $('#vibe_custom_model_name').val().trim();

        if (!name) { toastr.error('请填写配置别名'); return; }
        if (!url) { toastr.error('请填写 API 地址'); return; }
        if (!model) { toastr.error('请填写模型名称'); return; }

        let curId = vibeSettings.custom_config_id || 'new';
        if (curId === 'new') {
            // 新建
            curId = 'cfg_' + Date.now();
            if (!Array.isArray(vibeSettings.saved_custom_configs)) {
                vibeSettings.saved_custom_configs = [];
            }
            vibeSettings.saved_custom_configs.push({
                id: curId,
                name: name,
                url: url,
                key: key,
                model: model
            });
            vibeSettings.custom_config_id = curId;
        } else {
            // 编辑
            const cfg = vibeSettings.saved_custom_configs.find(c => c.id === curId);
            if (cfg) {
                cfg.name = name;
                cfg.url = url;
                cfg.key = key;
                cfg.model = model;
            }
        }

        // 更新活跃配置
        vibeSettings.custom_api_url = url;
        vibeSettings.custom_api_key = key;
        vibeSettings.custom_model_name = model;

        saveSettings();
        syncSettingsUI();
        toastr.success('自定义 API 配置已成功保存！');
    });

    // 删除选中的自定义配置
    $(document).on('click', '#vibe_delete_custom_api, #vibe_delete_custom_api_modal, #vibe_delete_custom_api_modal_mobile', function () {
        const curId = vibeSettings.custom_config_id;
        if (!curId || curId === 'new') return;

        if (Array.isArray(vibeSettings.saved_custom_configs)) {
            const idx = vibeSettings.saved_custom_configs.findIndex(c => c.id === curId);
            if (idx !== -1) {
                vibeSettings.saved_custom_configs.splice(idx, 1);
            }
        }

        vibeSettings.custom_config_id = 'new';
        vibeSettings.custom_api_url = '';
        vibeSettings.custom_api_key = '';
        vibeSettings.custom_model_name = '';

        saveSettings();
        syncSettingsUI();
        toastr.success('自定义配置已成功删除！');
    });
};

jQuery(document).ready(async () => {
    initVibeUI();
    await initExtensionSettings();
});
