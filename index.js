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
        if (window.innerWidth < 768) return;
        if (isOverResizeHandle(e.clientX, e.clientY)) {
            // 不阻止传播，让手柄的 onmousedown 正常触发，仅标记禁止拖拽
            return;
        }
    }, { capture: true });
    // 整个模态框区域均可拖拽（排除交互元素）—— 冒泡阶段，手柄的 stopPropagation 可正常阻断
    modalEl.addEventListener('mousedown', (e) => {
        if (window.innerWidth < 768) return;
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

        // 使用双指针索引映射模糊算法定位选区在原始 Markdown 中的真实物理区间
        const range = findRawRange(origMsgText, selectedText);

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
            console.log('[Vibe Writer] 模糊定位成功，<vibe-edit> 标签已注入，匹配区间:', range);
        } else {
            console.warn('[Vibe Writer] 模糊定位失败，跳过标签注入（将依赖模糊匹配回退）');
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

    } catch (e) {
        console.error(e);
        outputBox.val("Error: " + e.message);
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
const findRawRange = (rawStr, cleanSel) => {
    if (!rawStr || !cleanSel) return null;

    // 1. 标准化用户选中文本
    // Preserve characters that are content (e.g., brackets) while stripping only true markdown format symbols
    const normSel = cleanSel.replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!normSel) return null;

    // 2. 遍历 rawStr，构建标准化文本 + 原始索引映射表
    let normRaw = '';
    const mapping = []; // mapping[normRawIdx] = rawStrIdx
    let i = 0;
    let atLineStart = true; // 跟踪行首状态，用于识别行级 Markdown 语法

    while (i < rawStr.length) {
        const ch = rawStr[i];

        // ─── 换行：转为空格并标记下一位为行首 ───
        if (ch === '\n' || ch === '\r') {
            if (normRaw.length > 0 && normRaw[normRaw.length - 1] !== ' ') {
                mapping.push(i);
                normRaw += ' ';
            }
            i++;
            if (ch === '\r' && i < rawStr.length && rawStr[i] === '\n') i++; // \r\n
            atLineStart = true;
            while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++; // 跳过行首缩进
            continue;
        }

        // ─── 行首 Markdown 语法：跳过，不加入映射 ───
        if (atLineStart) {
            // 标题 # ## ###
            if (ch === '#') {
                while (i < rawStr.length && rawStr[i] === '#') i++;
                while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++;
                atLineStart = false;
                continue;
            }
            // 无序列表 "- " 或 "+ "（必须后接空白，避免误判破折号）
            if ((ch === '-' || ch === '+') &&
                (i + 1 >= rawStr.length || /[ \t\n]/.test(rawStr[i + 1]))) {
                i++;
                while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++;
                atLineStart = false;
                continue;
            }
            // 引用块 "> "（保持 atLineStart 支持嵌套 >> ）
            if (ch === '>' &&
                (i + 1 >= rawStr.length || /[ \t\n]/.test(rawStr[i + 1]))) {
                i++; while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++; continue; // 不置 false，支持 > > 嵌套
            }
            // 处理 <option> 和 </option> 标签（HTML 块），在任何位置都可跳过，并跳过紧随其后的换行
            if (rawStr.startsWith('<option>', i)) {
                i += '<option>'.length;
                // 跳过标签后可能的换行符或回车换行组合
                if (i < rawStr.length && (rawStr[i] === '\n' || rawStr[i] === '\r')) {
                    // 统一处理 \r\n 情形
                    if (rawStr[i] === '\r' && i + 1 < rawStr.length && rawStr[i + 1] === '\n') {
                        i += 2;
                    } else {
                        i++;
                    }
                }
                continue;
            }
            if (rawStr.startsWith('</option>', i)) {
                i += '</option>'.length;
                if (i < rawStr.length && (rawStr[i] === '\n' || rawStr[i] === '\r')) {
                    if (rawStr[i] === '\r' && i + 1 < rawStr.length && rawStr[i + 1] === '\n') {
                        i += 2;
                    } else {
                        i++;
                    }
                }
                continue;
            }
            // 有序列表 "1. " "10. "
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

        // ─── 行内 Markdown 格式符：跳过 ───
        // 行内 markdown 格式符（仅限真正用于格式的符号）
        if (/[*_~`]/.test(ch)) { i++; continue; }

        // ─── 普通空格/Tab：压缩为单空格 ───
        if (ch === ' ' || ch === '\t') {
            if (normRaw.length > 0 && normRaw[normRaw.length - 1] !== ' ') {
                mapping.push(i);
                normRaw += ' ';
            }
            i++;
            while (i < rawStr.length && (rawStr[i] === ' ' || rawStr[i] === '\t')) i++;
            continue;
        }

        // ─── 普通字符：建立映射 ───
        mapping.push(i);
        normRaw += ch.toLowerCase();
        i++;
        atLineStart = false;
    }

    // 3. 在标准化空间中检索
    const matchIdx = normRaw.indexOf(normSel);
    if (matchIdx === -1) return null;

    const normEndIdx = matchIdx + normSel.length;

    // 4. 回溯原始物理边界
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
    ],
    // ---- 模型管理 ----
    sync_with_st_model: true,       // true = 跟随酒馆主 API；false = 使用自定义 API
    selected_st_model: '',           // 主 API 模式下选中的模型名
    custom_api_url: '',              // 自定义 API 地址 (e.g. https://api.openai.com/v1)
    custom_api_key: '',              // 自定义 API Key
    custom_model_name: '',           // 自定义模型名称
    custom_config_id: 'new',         // 当前选中的自定义配置 ID
    saved_custom_configs: []         // 存储多个自定义配置的数组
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
                                    placeholder="例如：gg公益站"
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

    // 模型管理模式切换
    const syncMode = vibeSettings.sync_with_st_model !== false; // default true
    $('#vibe_sync_with_st_model').prop('checked', syncMode);
    $('#vibe_sync_model_section').toggle(syncMode);
    $('#vibe_custom_api_section').toggle(!syncMode);

    // 1. 同步主 API 模型列表
    syncSTModels();

    // 2. 同步自定义 API 列表及表单
    const $configSelect = $('#vibe_custom_config_select');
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

    const curId = vibeSettings.custom_config_id || 'new';
    if (curId === 'new') {
        $('#vibe_custom_config_name').val('');
        $('#vibe_custom_api_url').val('');
        $('#vibe_custom_api_key').val('');
        $('#vibe_custom_model_name').val('');
        $('#vibe_delete_custom_api').addClass('disabled').prop('disabled', true).css('opacity', 0.5);
    } else {
        const cfg = vibeSettings.saved_custom_configs.find(c => c.id === curId);
        if (cfg) {
            $('#vibe_custom_config_name').val(cfg.name || '');
            $('#vibe_custom_api_url').val(cfg.url || '');
            $('#vibe_custom_api_key').val(cfg.key || '');
            $('#vibe_custom_model_name').val(cfg.model || '');
            $('#vibe_delete_custom_api').removeClass('disabled').prop('disabled', false).css('opacity', 1.0);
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
        const $select = $('#vibe_st_model_select');
        if (!$select.length) return;

        $select.empty();
        let optionsCount = 0;

        if (selector) {
            $(selector).find('option').each(function() {
                const val = $(this).val();
                const text = $(this).text();
                if (val) {
                    $select.append(`<option value="${val}">${text}</option>`);
                    optionsCount++;
                }
            });
        }

        if (optionsCount > 0) {
            if (vibeSettings.selected_st_model && $select.find(`option[value="${vibeSettings.selected_st_model}"]`).length) {
                $select.val(vibeSettings.selected_st_model);
            } else {
                const activeModel = ST?.getChatCompletionModel?.();
                if (activeModel && $select.find(`option[value="${activeModel}"]`).length) {
                    $select.val(activeModel);
                    vibeSettings.selected_st_model = activeModel;
                    saveSettings();
                } else {
                    vibeSettings.selected_st_model = $select.val();
                    saveSettings();
                }
            }
        } else {
            $select.append('<option value="">—— 点击右侧刷新加载模型 ——</option>');
            if (vibeSettings.selected_st_model) {
                $select.append(`<option value="${vibeSettings.selected_st_model}" selected>${vibeSettings.selected_st_model} (已保存)</option>`);
            }
        }
    } catch (e) {
        console.warn('[Vibe Writer] syncSTModels error', e);
    }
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

    // ── 模型管理事件 ──

    // 切换跟随主API / 自定义API 模式
    $(document).on('change', '#vibe_sync_with_st_model', function () {
        const checked = $(this).prop('checked');
        vibeSettings.sync_with_st_model = checked;
        $('#vibe_sync_model_section').toggle(checked);
        $('#vibe_custom_api_section').toggle(!checked);
        saveSettings();
        if (checked) {
            syncSTModels();
        }
    });

    // 刷新主API模型列表 (通过调用酒馆内置的 status endpoint)
    $(document).on('click', '#vibe_refresh_models', async function () {
        const $btn = $(this);
        const $icon = $btn.find('i');
        $icon.addClass('fa-spin');
        $btn.prop('disabled', true);

        const $select = $('#vibe_st_model_select');
        $select.empty().append('<option value="">正在从酒馆接口拉取...</option>');

        try {
            const ST = window.SillyTavern?.getContext?.();
            if (!ST) throw new Error('无法连接到酒馆全局上下文');

            const oai = ST.chatCompletionSettings || {};
            const source = oai.chat_completion_source;
            if (!source) throw new Error('酒馆当前未选择任何 API 来源');

            // 构造状态请求体 (与酒馆自带的 status 逻辑完全一致)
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

            // 稍等 150ms 确保酒馆自身 JS 已响应并重绘了 DOM 的 Select 下拉框
            await new Promise(r => setTimeout(r, 150));

            // 同步并加载
            syncSTModels();

            // 如果更新完后下拉列表里有内容
            const options = $select.find('option').filter(function() { return $(this).val(); });
            if (options.length > 0) {
                toastr.success(`已成功同步并加载 ${options.length} 个模型！`);
            } else {
                toastr.warning('连接成功，但主 API 未返回任何可用模型。');
            }
        } catch (e) {
            console.error('[Vibe Writer] refresh models error', e);
            toastr.error('刷新失败: ' + e.message);
            // 失败时也同步一下，看能否从 DOM 中捞到缓存
            syncSTModels();
        } finally {
            $icon.removeClass('fa-spin');
            $btn.prop('disabled', false);
        }
    });

    // 选中主API模型
    $(document).on('change', '#vibe_st_model_select', function () {
        vibeSettings.selected_st_model = $(this).val();
        saveSettings();
    });

    // 选择不同的自定义 API 配置
    $(document).on('change', '#vibe_custom_config_select', function () {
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

    // 保存自定义API配置 (增/改)
    $(document).on('click', '#vibe_save_custom_api', function () {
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
    $(document).on('click', '#vibe_delete_custom_api', function () {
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
