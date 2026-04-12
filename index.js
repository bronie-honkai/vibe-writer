// index.js - Vibe Writer v1.2.0 (Architecture Refactor + ST Preset Integration)

const extensionName = "vibe-writer";
let selectedRange = null;
let selectedText = "";
let targetMesId = null;
let generatedTextCache = "";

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
                    </div>
                </div>

                <div class="vibe-original-box" id="vibe-preview-text">...</div>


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
            <!-- 四角拉伸手柄 -->
            <div class="vibe-resize-handle vibe-resize-tl"></div>
            <div class="vibe-resize-handle vibe-resize-tr"></div>
            <div class="vibe-resize-handle vibe-resize-bl"></div>
            <div class="vibe-resize-handle vibe-resize-br"></div>

            <div class="vibe-mobile-handle" id="vibe-mobile-resize-mobile">
                <div class="vibe-mobile-handle-bar"></div>
            </div>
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
                </div>

                <div class="vibe-original-box" id="vibe-preview-text-mobile">...</div>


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
            if (window.innerWidth < 768) {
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

    // 联动同步与可折叠菜单逻辑
    modal.find("#vibe-toggle-settings").on("click", function() {
        modal.find("#vibe-settings-drawer").slideToggle(200);
        $(this).toggleClass('active');
    });

    const $ctxNumber = modal.find("#vibe-ctx-number");
    const $outMin = modal.find('#vibe-out-min');
    const $outMax = modal.find('#vibe-out-max');

    $ctxNumber.on("input", function () { });
    $outMin.on('input', function () { });
    $outMax.on('input', function () { });

    // 监听输出框变化，允许手动编辑后直接应用
    const $diffView = modal.find('#vibe-diff-view');
    const $applyBtn = modal.find('#vibe-apply-btn');
    $diffView.on('input', function() {
        // 始终允许应用（空内容即为快速删除）
        $applyBtn.prop('disabled', false);
    });





    // 划词监听 - 即使模态打开也更新预览
    document.addEventListener("selectionchange", () => {
        const selection = window.getSelection();
        if (!selection.rangeCount) {
            // 选区完全消失，隐藏按钮
            btn.hide();
            return;
        }

        const text = selection.toString().trim();
        if (text.length > 1) {
            const range = selection.getRangeAt(0);
            const mesBlock = $(range.commonAncestorContainer).closest(".mes_text");

            if (mesBlock.length) {
                // 消息区域内的有效选区
                selectedRange = range;
                selectedText = text;
                const mesDiv = mesBlock.closest(".mes");
                targetMesId = mesDiv.attr("mesid") || mesDiv.attr("id");

                if (targetMesId) {
                    // 始终显示浮动按钮（模态未打开时）
                    const isAnyModalActive = $("#vibe-modal").hasClass("active") || $("#vibe-modal-mobile").hasClass("active");
                    if (!isAnyModalActive) {
                        showFloatButton(btn, range);
                    } else {
                        btn.hide();
                    }

                    // 更新已选字符计数和预览（更新当前活跃的模态框）
                    try {
                        // 确定当前要更新的目标模态框（PC 或 Mobile）
                        const activeModal = $("#vibe-modal-mobile").hasClass("active") ? $("#vibe-modal-mobile") : modal;
                        const pickActive = (baseId) => {
                            let $el = activeModal.find('#' + baseId);
                            if ($el.length) return $el;
                            return activeModal.find('#' + baseId + '-mobile');
                        };

                        const cnt = selectedText.length;
                        pickActive('vibe-selected-count').text(cnt);
                        pickActive('vibe-preview-text').text(selectedText);

                        // 计算自动默认范围（90% - 110%）
                        const autoMin = Math.max(1, Math.floor(cnt * 0.9));
                        const autoMax = Math.max(1, Math.ceil(cnt * 1.1));

                        const $outMin = pickActive('vibe-out-min');
                        const $outMax = pickActive('vibe-out-max');
                        const curMin = parseInt($outMin.val(), 10);
                        const curMax = parseInt($outMax.val(), 10);

                        // 判断是否覆盖：如果当前为 NaN/0，或等于上次自动设置的值（说明未被用户改动），则写入新的自动默认
                        const prevAutoMin = activeModal.data('vibe-prev-automin') || 0;
                        const prevAutoMax = activeModal.data('vibe-prev-automax') || 0;

                        if ((!curMin && !curMax) || (curMin === prevAutoMin && curMax === prevAutoMax)) {
                            $outMin.val(autoMin);
                            $outMax.val(autoMax);
                            activeModal.data('vibe-prev-automin', autoMin);
                            activeModal.data('vibe-prev-automax', autoMax);
                        }

                        pickActive('vibe-output-count').text(0);

                        // 有选区时启用生成按钮
                        pickActive('vibe-gen-btn').prop('disabled', false);
                    } catch (e) { /* ignore */ }

                    // 有效选区处理完毕，直接返回，不隐藏按钮
                    return;
                }
            }
        }

        // 到达此处说明：选区无效 / 不在 .mes_text 内 / 长度不足
        // 使用短延迟隐藏，避免用户正在拖选时按钮闪烁
        const isAnyModalActive = $("#vibe-modal").hasClass("active") || $("#vibe-modal-mobile").hasClass("active");
        if (!btn.is(":hover") || isAnyModalActive) {
            btn.hide();
        }
    });

    // 按钮点击 (呼出窗口)
    btn.on("mousedown", (e) => {
        e.preventDefault(); e.stopPropagation();
        try {
            // 移动端使用独立 modal，不改动 PC 流程
            if (window.innerWidth < 768) {
                const mobileModal = $("#vibe-modal-mobile");
                if (mobileModal && mobileModal.length) {
                    openModal(mobileModal);
                    if (mobileModal.hasClass && mobileModal.hasClass('active')) {
                        btn.hide();
                    } else {
                        btn.show();
                    }
                    return;
                }
            }

            // 桌面默认行为
            openModal(modal);
            // 仅在模态成功激活时隐藏悬浮按钮，避免在错误情况下消失
            if (modal && modal.hasClass && modal.hasClass('active')) {
                btn.hide();
            } else {
                btn.show();
            }
        } catch (err) {
            console.error('[Vibe] openModal error', err);
            try { btn.show(); } catch (e) { }
        }
    });

    // 生成与应用（使用事件委托，避免重绘后丢失绑定）
    $(document).off('click.vibe', '#vibe-gen-btn').on('click.vibe', '#vibe-gen-btn', async function (e) {
        e.preventDefault(); e.stopPropagation();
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



        $m_ctxNumber.on('input', function () { });
        $m_outMin.on('input', function () { });
        $m_outMax.on('input', function () { });


        // 生成与应用（移动端）
        $(document).off('click.vibe', '#vibe-gen-btn-mobile').on('click.vibe', '#vibe-gen-btn-mobile', async function (e) {
            e.preventDefault(); e.stopPropagation();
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
    modalEl.addEventListener('mousedown', (e) => {
        if (window.innerWidth < 768) return; // 手机端禁用拖拽
        if (isInteractiveElement(e.target)) return;
        if (cornerResizeState && cornerResizeState.isResizing) return;
 // 跳过交互元素

        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;

        // 获取计算后的位置，因为 active 时可能是 transform 居中的
        const rect = modalEl.getBoundingClientRect();
        initialLeft = rect.left;
        initialTop = rect.top;

        // 移除 transform 以便 absolute 定位生效
        modalEl.style.transform = "none";
        modalEl.style.left = initialLeft + "px";
        modalEl.style.top = initialTop + "px";

        window.addEventListener('mousemove', onDrag, { capture: true });
        window.addEventListener('mouseup', stopDrag, { capture: true });
    }, { capture: true });


    // 允许顶部的白色横条也触发拖拽（桌面鼠标 & 触摸支持）
    const mobileHandleEl = document.getElementById("vibe-mobile-resize") || document.getElementById("vibe-mobile-resize-mobile");
    if (mobileHandleEl) {
        try { mobileHandleEl.style.cursor = 'move'; } catch (e) { }

        // 触摸设备上也允许通过顶部条拖拽
        mobileHandleEl.ontouchstart = (e) => {
            if (!e.touches || e.touches.length !== 1) return;
            isDragging = true;
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
            const rect = modalEl.getBoundingClientRect();
            initialLeft = rect.left;
            initialTop = rect.top;
            modalEl.style.transform = "none";
            modalEl.style.left = initialLeft + "px";
            modalEl.style.top = initialTop + "px";
            document.ontouchmove = function (ev) {
                if (!isDragging) return;
                const touch = ev.touches[0];
                const dx = touch.clientX - startX;
                const dy = touch.clientY - startY;
                let newLeft = initialLeft + dx;
                let newTop = initialTop + dy;
                // 边界限制
                const w = modalEl.offsetWidth;
                const h = modalEl.offsetHeight;
                newLeft = Math.max(100 - w, Math.min(newLeft, window.innerWidth - 100));
                newTop = Math.max(100 - h, Math.min(newTop, window.innerHeight - 100));
                modalEl.style.left = `${newLeft}px`;
                modalEl.style.top = `${newTop}px`;
            };
            document.ontouchend = stopDrag;
        };
    }

    function onDrag(e) {
        if (!isDragging) return;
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
                if (window.innerWidth < 768) return;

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

    // --- 4. 移动端：已使用 PC 式居中浮窗，禁用原来的 bottom-sheet 上拉调整以避免冲突 ---
    const resizeHandle = document.getElementById("vibe-mobile-resize") || document.getElementById("vibe-mobile-resize-mobile");
    if (resizeHandle) {
        // 保留 touch 行为用于拖拽（在上面我们已绑定），但禁用原来的 resize 逻辑
        resizeHandle.ontouchstart = (e) => { /* noop: resize disabled in PC-mode-on-mobile */ };
        resizeHandle.ontouchmove = (e) => { /* noop */ };
        resizeHandle.ontouchend = (e) => { /* noop */ };
    }
};

// ================= 辅助功能 =================

const showFloatButton = (btn, range) => {
    const rect = range.getBoundingClientRect();
    const scrollTop = $(window).scrollTop();
    // 放在选区上方居中
    btn.css({
        top: (rect.top + scrollTop - 45) + "px",
        left: (rect.left + (rect.width / 2) - (btn.width() / 2)) + "px",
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
    const isValidSelection = selectedText && selectedText.trim().length > 1;
    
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
    if (winW >= 768) {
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
    const pick = (base) => {
        let $el = modal.find('#' + base);
        if ($el && $el.length) return $el;
        $el = modal.find('#' + base + '-mobile');
        return $el;
    };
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

    // 用于在 finally 中清理标签
    let tagInjected = false;
    let injectedMsgId = null;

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

        if (origMsgText.includes(selectedText)) {
            const taggedMsg = origMsgText.replace(
                selectedText,
                `<vibe-edit>${selectedText}</vibe-edit>`
            );
            await TavernHelper.setChatMessages([{
                message_id: targetIndex,
                message: taggedMsg
            }]);
            tagInjected = true;
            injectedMsgId = targetIndex;
            console.log('[Vibe Writer] <vibe-edit> 标签已注入');
        } else {
            console.warn('[Vibe Writer] 无法直接匹配 selectedText，跳过标签注入（将依赖模糊匹配回退）');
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

        // 根据设置分支处理生成请求
        let result = '';

        if (vibeSettings.use_st_preset) {
            // 分支 A：使用酒馆预设 (TavernHelper 方案)
            let originalPreset = null;
            const targetPreset = vibeSettings.selected_st_preset;

            try {
                // 如果需要切换预设，使用 render: 'none' 无感切换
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
            // 分支 B：绕过预设，使用自带系统提示词 (TavernHelper 方案)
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

    } catch (e) {
        console.error(e);
        outputBox.val("Error: " + e.message);
        // 生成失败时也要清理标签
        if (tagInjected && injectedMsgId !== null) {
            try { cleanupVibeEditTags(injectedMsgId); } catch (_) { /* ignore */ }
        }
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

// ---- 文本清洗 & 模糊匹配工具 (回退用) ----

const normalize = (text) => {
    if (!text) return '';
    return text
        .replace(/[*_~`]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const fuzzyFindAndReplace = (originalMessage, selectedText, editedText) => {
    // 策略 1: 直接匹配
    if (originalMessage.includes(selectedText)) {
        console.log('[Vibe Writer] 模糊回退-策略1命中: 直接匹配');
        return originalMessage.replace(selectedText, editedText);
    }
    // 策略 2: normalize 后定位 + 宽容正则
    const normOrig = normalize(originalMessage);
    const normSel = normalize(selectedText);
    const normIdx = normOrig.indexOf(normSel);
    if (normIdx !== -1) {
        const chars = selectedText.split('');
        let pattern = '';
        for (let i = 0; i < chars.length; i++) {
            const ch = chars[i];
            if (/[*_~`]/.test(ch)) { pattern += '[*_~`]*'; }
            else if (/\s/.test(ch)) { pattern += '\\s+'; }
            else { pattern += '[*_~`]*' + escapeRegex(ch); }
        }
        pattern += '[*_~`]*';
        try {
            const flexRegex = new RegExp(pattern, 's');
            if (flexRegex.test(originalMessage)) {
                console.log('[Vibe Writer] 模糊回退-策略2命中');
                return originalMessage.replace(flexRegex, editedText);
            }
        } catch (e) { /* ignore */ }
    }
    // 策略 3: 字符映射法
    if (normIdx !== -1) {
        const mapping = [];
        let ni = 0;
        for (let oi = 0; oi < originalMessage.length && ni <= normOrig.length; oi++) {
            const ch = originalMessage[oi];
            if (/[*_~`]/.test(ch)) continue;
            if (/\s/.test(ch)) {
                if (ni < normOrig.length && normOrig[ni] === ' ') {
                    mapping[ni] = oi; ni++;
                    while (oi + 1 < originalMessage.length && /\s/.test(originalMessage[oi + 1])) oi++;
                }
            } else { mapping[ni] = oi; ni++; }
        }
        const origStart = mapping[normIdx];
        const normEnd = normIdx + normSel.length;
        const origEnd = normEnd < mapping.length ? mapping[normEnd] : originalMessage.length;
        if (origStart !== undefined && origEnd !== undefined && origStart < origEnd) {
            console.log('[Vibe Writer] 模糊回退-策略3命中');
            return originalMessage.substring(0, origStart) + editedText + originalMessage.substring(origEnd);
        }
    }
    return null;
};

// ================= 核心：文本替换逻辑 (标签注入策略) =================

const applyChanges = async (modal) => {
    const editedText = (modal.find('#vibe-diff-view').val() || modal.find('#vibe-diff-view-mobile').val() || '').trim();
    if (!targetMesId) return alert('目标消息 ID 丢失，请重新选取文本。');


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
    ]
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
    // 确保 custom_regexes 是数组
    if (!Array.isArray(vibeSettings.custom_regexes)) {
        vibeSettings.custom_regexes = JSON.parse(JSON.stringify(defaultSettings.custom_regexes));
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
    const $select = $('#vibe_st_preset_select');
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
                    <div id="vibe_add_regex_btn" class="menu_button" style="margin-top:6px; display:flex; justify-content:center; align-items:center; gap:5px; white-space:nowrap; padding: 5px 0;"><i class="fa-solid fa-plus"></i> 新建正则过滤</div>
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
            });
        }
    } catch (e) { /* ignore */ }

    console.log('[Vibe Writer] Settings initialized');
};

// 渲染正则规则列表
const renderVibeRegexList = () => {
    const $container = $('#vibe_regex_list_container');
    $container.empty();
    if (!Array.isArray(vibeSettings.custom_regexes)) {
        vibeSettings.custom_regexes = [];
    }
    vibeSettings.custom_regexes.forEach((rule, index) => {
        const itemHtml = `
            <div class="vibe-regex-item" style="display:flex;flex-direction:column;gap:4px;padding:8px;margin-bottom:6px;border:1px solid var(--smart-theme-border-color);border-radius:6px;">
                <div style="display:flex;align-items:center;gap:8px;">
                    <label class="checkbox_label" style="font-weight:normal;flex-shrink:0;">
                        <input type="checkbox" class="vibe-regex-enable" data-index="${index}" ${rule.enabled ? 'checked' : ''}>
                        <span style="font-size:0.85em;">启用</span>
                    </label>
                    <span style="font-size:0.8em;opacity:0.5;">#${index + 1}</span>
                    <div class="menu_button menu_button_icon vibe-regex-delete" data-index="${index}" title="删除此规则" style="margin-left:auto;flex-shrink:0;">
                        <i class="fa-solid fa-trash"></i>
                    </div>
                </div>
                <div>
                    <label style="font-size:0.85em;opacity:0.7;">正则表达式 (含 /pattern/flags)</label>
                    <input type="text" class="text_pole vibe-regex-pattern" data-index="${index}" value="${rule.pattern ? rule.pattern.replace(/"/g, '&quot;') : ''}" placeholder="/<think>[\\s\\S]*?<\\/think>\\n*/gi">
                </div>
                <div>
                    <label style="font-size:0.85em;opacity:0.7;">替换为</label>
                    <input type="text" class="text_pole vibe-regex-replacement" data-index="${index}" value="${rule.replacement ? rule.replacement.replace(/"/g, '&quot;') : ''}" placeholder="留空表示删除匹配内容">
                </div>
            </div>
        `;
        $container.append(itemHtml);
    });
};

// 同步设置 UI
const syncSettingsUI = () => {
    // 预设开关
    $('#vibe_use_st_preset').prop('checked', !!vibeSettings.use_st_preset);
    $('#vibe_st_preset_select').prop('disabled', !vibeSettings.use_st_preset);
    if (vibeSettings.selected_st_preset) {
        $('#vibe_st_preset_select').val(vibeSettings.selected_st_preset);
    }
    // 系统提示词 (仅 use_st_preset=false 时显示)
    $('#vibe_sysprompt_section').css('display', vibeSettings.use_st_preset ? 'none' : '');
    $('#vibe_system_prompt').val(vibeSettings.system_prompt || '');
    // 正则列表
    renderVibeRegexList();
};

// 绑定设置面板事件
const bindSettingsEvents = () => {
    // 全局配置导入
    $(document).on('click', '#vibe_config_import', function () {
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
    $(document).on('click', '#vibe_config_export', function () {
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
    $(document).on('change', '#vibe_use_st_preset', function () {
        vibeSettings.use_st_preset = $(this).prop('checked');
        $('#vibe_st_preset_select').prop('disabled', !vibeSettings.use_st_preset);
        $('#vibe_sysprompt_section').css('display', vibeSettings.use_st_preset ? 'none' : '');
        saveSettings();
    });

    // 酒馆预设选择
    $(document).on('change', '#vibe_st_preset_select', function () {
        vibeSettings.selected_st_preset = $(this).val();
        saveSettings();
    });

    // System Prompt 编辑
    $(document).on('input', '#vibe_system_prompt', function () {
        vibeSettings.system_prompt = $(this).val();
        saveSettings();
    });

    // 正则过滤设置 (多规则 - 事件委托)
    $(document).on('click', '#vibe_add_regex_btn', function () {
        if (!Array.isArray(vibeSettings.custom_regexes)) {
            vibeSettings.custom_regexes = [];
        }
        vibeSettings.custom_regexes.push({ enabled: true, pattern: '', replacement: '' });
        renderVibeRegexList();
        saveSettings();
    });
    $(document).on('change', '.vibe-regex-enable', function () {
        const index = $(this).data('index');
        if (vibeSettings.custom_regexes[index] !== undefined) {
            vibeSettings.custom_regexes[index].enabled = $(this).prop('checked');
            saveSettings();
        }
    });
    $(document).on('input', '.vibe-regex-pattern', function () {
        const index = $(this).data('index');
        if (vibeSettings.custom_regexes[index] !== undefined) {
            vibeSettings.custom_regexes[index].pattern = $(this).val();
            saveSettings();
        }
    });
    $(document).on('input', '.vibe-regex-replacement', function () {
        const index = $(this).data('index');
        if (vibeSettings.custom_regexes[index] !== undefined) {
            vibeSettings.custom_regexes[index].replacement = $(this).val();
            saveSettings();
        }
    });
    $(document).on('click', '.vibe-regex-delete', function () {
        const index = $(this).data('index');
        if (vibeSettings.custom_regexes[index] !== undefined) {
            vibeSettings.custom_regexes.splice(index, 1);
            renderVibeRegexList();
            saveSettings();
        }
    });

    // 手动刷新预设列表
    $(document).on('click', '#vibe_refresh_presets', function () {
        populatePresetSelector();
        syncSettingsUI();
        toastr.success('预设列表已刷新');
    });
};

jQuery(document).ready(async () => {
    initVibeUI();
    await initExtensionSettings();
});
