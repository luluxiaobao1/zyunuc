/* ==========================================================
   app.js — 访问控制原型交互
   两个视图：结算单元列表、资源组管理列表。
   纯前端假数据：搜索过滤、分页、每页条数、跳页。
   ========================================================== */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function hidePages() {
    for (var i = 0; i < arguments.length; i++) {
      var page = $(arguments[i]);
      if (page) page.hidden = true;
    }
  }
  var ecsOpenOverview = null;

  /* ==========================================================
     工作台总览页切换
     ========================================================== */
  function initDashboard() {
    var dashPage = $('dashboard-page');
    var mainContainer = $('main-container');
    // 找到文字包含「工作台总览」的 nav-btn
    var dashBtn = null;
    var navBtns = document.querySelectorAll('.nav-btn');
    for (var i = 0; i < navBtns.length; i++) {
      if (navBtns[i].textContent.indexOf('工作台总览') > -1) {
        dashBtn = navBtns[i];
        break;
      }
    }

    if (!dashBtn || !dashPage || !mainContainer) return;

    // 标签页切换通用函数
    function initTabs(section) {
      var tabs = section.querySelectorAll('.dash-tab');
      tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
          tabs.forEach(function (t) { t.classList.remove('active'); });
          tab.classList.add('active');
        });
      });
    }

    // 初始化所有 tab 区域
    dashPage.querySelectorAll('.dash-section').forEach(function (sec) { initTabs(sec); });

    function showDashboard() {
      hidePages('ecs-page', 'ticket-page', 'profile-page', 'org-page', 'agent-wb-page');
      dashPage.hidden = false;
      mainContainer.hidden = true;
      dashBtn.style.background = '#EEF6FF';
      dashBtn.style.color = 'var(--primary-color)';
      dashBtn.style.borderColor = 'var(--primary-color)';
    }

    function hideDashboard() {
      dashPage.hidden = true;
      mainContainer.hidden = false;
      dashBtn.style.background = '';
      dashBtn.style.color = '';
      dashBtn.style.borderColor = '';
    }

    $('dash-res-body').addEventListener('click', function (event) {
      if (!event.target.closest('a[href="#ecs-page"]')) return;
      event.preventDefault();
      hideDashboard();
      $('ecs-page').hidden = false;
      $('ecs-menu').querySelectorAll('details[open]').forEach(function (group) { group.open = false; });
      $('ecs-menu').scrollTop = 0;
      $('ecs-scroll').scrollTop = 0;
      if (ecsOpenOverview) {
        ecsOpenOverview();
      } else {
        $('ecs-tabs').firstElementChild.click();
      }
    });

    dashBtn.addEventListener('click', function () {
      if (!dashPage.hidden) {
        hideDashboard();
      } else {
        showDashboard();
      }
    });

    // 点击菜单链接时关闭总览页、切回正常视图
    document.querySelectorAll('.menu-link[data-page]').forEach(function (link) {
      link.addEventListener('click', function () {
        if (!dashPage.hidden) hideDashboard();
      });
    });
  }

  /* ==========================================================
     资源概览模块（数据驱动）
     - 汇总指标 / 分类筛选 / 搜索 / 仅看有资源 / 卡片-列表视图 / 分组折叠
     ========================================================== */
  // desc：产品简介，用于「暂无资源」时替代数字展示
  var RES_PRODUCTS = [
    { name: '云服务器 ECS', abbr: 'ECS', cat: '计算', count: 12, unit: '台', desc: '弹性可伸缩的云端计算服务' },
    { name: '负载均衡 SLB', abbr: 'SLB', cat: '计算', count: 4, unit: '个', desc: '流量分发与高可用保障' },
    { name: '私有网络 VPC', abbr: 'VPC', cat: '计算', count: 3, unit: '个', desc: '隔离安全的专有网络环境' },
    { name: '容器引擎 CCE', abbr: 'CCE', cat: '计算', count: 2, unit: '个集群', desc: '高性能容器集群托管服务' },
    { name: '弹性公网 EIP', abbr: 'EIP', cat: '计算', count: 8, unit: '个', desc: '独立可绑定的公网 IP 资源' },
    { name: '云硬盘 CDS', abbr: 'CDS', cat: '存储', count: 24, unit: '块', desc: '高可靠低时延的块存储' },
    { name: '对象存储 OBS', abbr: 'OBS', cat: '存储', count: 6, unit: '个桶', desc: '稳定、安全、可靠的云存储' },
    { name: '文件存储 NAS', abbr: 'NAS', cat: '存储', count: 0, unit: '个', desc: '可共享访问的弹性文件存储' },
    { name: '密钥管理 KMS', abbr: 'KMS', cat: '存储', count: 0, unit: '个', desc: '密钥全生命周期安全托管' },
    { name: '分布式数据库 TiDB', abbr: 'TiDB', cat: '数据库', count: 3, unit: '个', desc: '海量数据弹性扩展数据库' },
    { name: '云数据库 RDS', abbr: 'RDS', cat: '数据库', count: 5, unit: '个实例', desc: '稳定可靠的关系型数据库' },
    { name: '缓存 Redis', abbr: 'RDS', cat: '数据库', count: 2, unit: '个', desc: '高性能内存数据库服务' },
    { name: '内容分发网络 CDN', abbr: 'CDN', cat: '视频云', count: 14, unit: '个域名', desc: '就近加速的内容分发网络' },
    { name: '媒体处理 MPC', abbr: 'MPC', cat: '视频云', count: 0, unit: '个项目', desc: '大规模音视频转码处理' },
    { name: '视频点播 VOD', abbr: 'VOD', cat: '视频云', count: 4, unit: '个', desc: '视频流畅播放服务' },
    { name: '视频直播 LIVE', abbr: 'LIVE', cat: '视频云', count: 2, unit: '个', desc: '大规模实时转码低延时' },
    { name: 'API市场 APIMKT', abbr: 'API', cat: 'API市场', count: 0, unit: '个应用', desc: '丰富的 API 能力即开即用' },
    { name: '函数计算 FC', abbr: 'FC', cat: 'Serverless', count: 7, unit: '个函数', desc: '面向函数编程的 Serverless' },
    { name: '消息队列 Pulsar', abbr: 'MQ', cat: 'Serverless', count: 3, unit: '个', desc: '企业级分布式消息服务' },
    { name: '智能体交互 AIMI', abbr: 'AIMI', cat: '智能体', count: 0, unit: '个资源', desc: '开箱即用的智能体对话' },
    { name: '智能体平台 AGENT', abbr: 'AGT', cat: '智能体', count: 5, unit: '个', desc: '智能体编排与托管平台' },
    { name: '大语言模型 LLM', abbr: 'LLM', cat: 'AI开发', count: 9, unit: '个', desc: '多款主流大模型在线调用' },
    { name: '图像理解 IU', abbr: 'IU', cat: 'AI开发', count: 0, unit: '个', desc: '图像内容理解与解析' },
    { name: '语音识别 ASR', abbr: 'ASR', cat: 'AI开发', count: 3, unit: '个', desc: '高准确率语音转文字' },
    { name: 'OCR识别 OCR', abbr: 'OCR', cat: 'AI开发', count: 6, unit: '个', desc: '文档识别、统一识别' },
    { name: '云舟观测 GC', abbr: 'GC', cat: '数智应用', count: 1, unit: '个', desc: '一站式可观测运维平台' },
    { name: '日志服务 LTS', abbr: 'LTS', cat: '数智应用', count: 5, unit: '个', desc: '日志采集检索与分析' },
    { name: '数据智能 BI', abbr: 'BI', cat: '数智应用', count: 0, unit: '个', desc: '数据可视化分析与洞察' },
    { name: '生活物联网 LifeIOT', abbr: 'IOT', cat: '物联网', count: 2, unit: '个', desc: '智能设备互联解决方案' },
    { name: '设备接入 IoTHub', abbr: 'HUB', cat: '物联网', count: 0, unit: '个', desc: '海量设备安全接入管理' }
  ];

  /* 更多产品（待开通）：cat 用于分类筛选，rec 表示「推荐」 */
  var MORE_PRODUCTS = [
    { name: '函数计算 FC', cat: 'Serverless', desc: '面向函数编程与配置的Se…', rec: true },
    { name: '消息队列 Pulsar', cat: 'Serverless', desc: '开源的企业级分布式消息…' },
    { name: 'P2P内容分发 PCDN', cat: '视频云', desc: '利用闲置资源而构建的低…', rec: true },
    { name: '内容审核 CM', cat: '数智应用', desc: '图片审核、文本审核、音…' },
    { name: '大语言模型 LLM', cat: 'AI开发', desc: 'glm-5.2、qwen3.7-max…', rec: true },
    { name: '图像理解 IU', cat: 'AI开发', desc: 'paddleocr-vl-1.6、qwen…' },
    { name: '图像生成 IC', cat: 'AI开发', desc: 'qwen-image-2512' },
    { name: '语音识别 ASR', cat: 'AI开发', desc: 'qwen3-asr-1.7b、paraf…' },
    { name: '语音合成 TTS', cat: 'AI开发', desc: 'chattts、cosyvoice2…' },
    { name: '视频生成 VS', cat: '视频云', desc: 'wan2.1-t2v-14b' },
    { name: 'OCR识别 OCR', cat: 'AI开发', desc: '文档识别、统一识别 OCR…' },
    { name: '大模型开发 TLM', cat: 'AI开发', desc: '大模型微调、训练', rec: true },
    { name: 'AI标注 TLP', cat: 'AI开发', desc: '集成大模型标注和机器学…' },
    { name: 'AI评测 TEP', cat: 'AI开发', desc: '评估大模型和智能体' },
    { name: 'AI沙箱 Sandbox', cat: '智能体', desc: '提供安全隔离的沙箱环境', rec: true },
    { name: '智能体记忆 AMS', cat: '智能体', desc: '为大模型应用设计的记忆层…' },
    { name: '对象存储 OBS', cat: '存储', desc: '稳定、安全、可靠的云存储…' },
    { name: '文件系统 PoleFS', cat: '存储', desc: '可大规模共享访问，弹性扩…' },
    { name: '域名管理 DNS', cat: '计算', desc: '外网域名和内网域名便捷统…' },
    { name: '证书管理 SSL', cat: '计算', desc: '为您提供 SSL 证书的上传…' },
    { name: '云数据库 MySQL', cat: '数据库', desc: '稳定可靠、可弹性伸缩的关…' },
    { name: 'KV数据库 ZestKV', cat: '数据库', desc: '360自研兼容Redis协议的…' },
    { name: '向量数据库 Milvus', cat: '数据库', desc: '专为大规模向量数据检索和…', rec: true },
    { name: '云数据库 PGSQL', cat: '数据库', desc: 'PostgreSQL关系型数据库' },
    { name: 'KV数据库 ETCD', cat: '数据库', desc: '数据库 ETCD' },
    { name: '视频会议 VCS', cat: '视频云', desc: '稳定安全的低延迟互动会议…' },
    { name: '视频直播 LIVE', cat: '视频云', desc: '大规模实时转码、低延时的…' },
    { name: '视频点播 VOD', cat: '视频云', desc: '视频流畅播放服务' },
    { name: '音视频通话 RTC', cat: '视频云', desc: '便捷的跨平台实时音视频互…' },
    { name: '生活物联网 LifeIOT', cat: '物联网', desc: '智能设备互联解决方案' },
    { name: '设备接入 IoTHub', cat: '物联网', desc: '海量设备安全接入管理' },
    { name: 'API市场 APIMKT', cat: 'API市场', desc: '丰富的 API 能力即开即用' }
  ];

  var RES_CATS = ['全部', '计算', '存储', '数据库', '视频云', 'Serverless', 'API市场', 'AI开发', '智能体', '数智应用', '物联网'];

  // 分类配色：图标底色
  // 统一使用品牌蓝色系，避免多色过于花哨
  var RES_ICON_BG = 'linear-gradient(135deg,#9dc4ff,#0066FF)';
  var RES_CAT_COLOR = {
    '计算': RES_ICON_BG,
    '存储': RES_ICON_BG,
    '数据库': RES_ICON_BG,
    '视频云': RES_ICON_BG,
    'Serverless': RES_ICON_BG,
    'API市场': RES_ICON_BG,
    'AI开发': RES_ICON_BG,
    '智能体': RES_ICON_BG,
    '数智应用': RES_ICON_BG,
    '物联网': RES_ICON_BG
  };

  var ICON_COLLAPSE = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M6 9l6 6 6-6"/></svg>';

  function initResourceOverview() {
    var body = $('dash-res-body');
    if (!body) return;

    var tipBox = $('dash-res-tip');
    var catsBox = $('dash-res-cats');
    var footBox = $('dash-res-foot');
    var searchInput = $('dash-res-search');
    var updatedEl = $('dash-res-updated');
    var refreshBtn = $('dash-res-refresh');

    var state = {
      cat: '全部',
      keyword: '',
      view: 'card',
      expanded: false,
      collapsedGroups: {}
    };

    var COLLAPSED_LIMIT = 5; // 「全部」分组时每组默认展示条数

    function pad(n) { return n < 10 ? '0' + n : '' + n; }

    function stampNow() {
      var d = new Date();
      if (updatedEl) {
        updatedEl.textContent = '数据更新于 ' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
          ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
      }
    }

    function filtered() {
      var kw = state.keyword.trim().toLowerCase();
      return RES_PRODUCTS.filter(function (p) {
        if (state.cat !== '全部' && p.cat !== state.cat) return false;
        if (kw && p.name.toLowerCase().indexOf(kw) < 0 && p.abbr.toLowerCase().indexOf(kw) < 0) return false;
        return true;
      });
    }

    // 已开通产品：以提示文案呈现（替代原独立卡片）
    var ICON_INFO = '<svg viewBox="0 0 14 14" fill="none" width="13" height="13" aria-hidden="true">' +
      '<circle cx="7" cy="7" r="5.5" stroke="currentColor" stroke-width="1.2"/>' +
      '<path d="M7 6.3v3.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>' +
      '<circle cx="7" cy="4.4" r="0.6" fill="currentColor"/></svg>';

    function renderStats() {
      if (!tipBox) return;
      tipBox.innerHTML = ICON_INFO + '当前账号共有 <strong>' + RES_PRODUCTS.length +
        '</strong> 个已开通产品，部分产品尚未接入资源管理，实例数据仅供参考';
    }

    function renderCats() {
      if (!catsBox) return;
      catsBox.innerHTML = RES_CATS.map(function (c) {
        var n = c === '全部'
          ? RES_PRODUCTS.length
          : RES_PRODUCTS.filter(function (p) { return p.cat === c; }).length;
        if (!n) return '';
        return '<button type="button" class="dash-cat-tab' + (state.cat === c ? ' active' : '') +
          '" role="tab" data-cat="' + escapeHtml(c) + '">' + escapeHtml(c) +
          '<span class="dash-cat-badge">' + n + '</span></button>';
      }).join('');
    }

    function cardHtml(p) {
      var bg = RES_CAT_COLOR[p.cat] || RES_ICON_BG;
      // 暂无资源时展示产品简介，替代「暂无资源」文案
      var num = p.count > 0
        ? '<span class="dash-res-card2-count">' + p.count + '<span class="dash-res-card2-unit"> ' + escapeHtml(p.unit) + '</span></span>'
        : '<span class="dash-res-card2-desc" title="' + escapeHtml(p.desc || '') + '">' + escapeHtml(p.desc || '') + '</span>';
      var target = p.abbr === 'ECS' ? '#ecs-page' : 'javascript:void(0)';
      return '<a class="dash-res-card2' + (p.count > 0 ? '' : ' is-empty') + '" href="' + target + '" title="' + escapeHtml(p.name) + '">' +
        '<span class="dash-res-card2-ico" style="background:' + bg + '">' + escapeHtml(p.abbr) + '</span>' +
        '<span class="dash-res-card2-info">' +
        '<span class="dash-res-card2-name"><span class="dash-res-card2-name-text">' + escapeHtml(p.name) + '</span></span>' + num +
        '</span></a>';
    }

    function groupHtml(cat, items) {
      var collapsed = !!state.collapsedGroups[cat];
      var shown = items;
      if (!collapsed && !state.expanded && state.cat === '全部' && items.length > COLLAPSED_LIMIT) {
        shown = items.slice(0, COLLAPSED_LIMIT);
      }
      var more = items.length - shown.length;
      return '<div class="dash-res-group" data-group="' + escapeHtml(cat) + '">' +
        '<div class="dash-res-group-hd">' +
        '<span class="dash-group-name">' + escapeHtml(cat) +
        '<span class="dash-cat-badge">' + items.length + '</span></span>' +
        '<button type="button" class="dash-group-toggle' + (collapsed ? ' collapsed' : '') +
        '" data-group-toggle="' + escapeHtml(cat) + '">' + (collapsed ? '展开' : '收起') + ICON_COLLAPSE + '</button>' +
        '</div>' +
        (collapsed ? '' : '<div class="dash-res-grid">' + shown.map(cardHtml).join('') + '</div>' +
          (more > 0 ? '<div class="dash-res-foot"><span class="dash-res-updated">该分类还有 ' + more + ' 项，点击下方「展开全部」查看</span></div>' : '')) +
        '</div>';
    }

    function renderBody() {
      var list = filtered();
      body.setAttribute('data-view', state.view);

      if (!list.length) {
        body.innerHTML = '<div class="dash-res-empty">没有匹配的产品，试试调整筛选条件</div>';
        if (footBox) footBox.innerHTML = '';
        return;
      }

      if (state.cat === '全部') {
        var order = RES_CATS.slice(1);
        var html = '';
        order.forEach(function (c) {
          var items = list.filter(function (p) { return p.cat === c; });
          if (items.length) html += groupHtml(c, items);
        });
        body.innerHTML = html;
      } else {
        body.innerHTML = '<div class="dash-res-grid">' + list.map(cardHtml).join('') + '</div>';
      }

      // footer：仅在「全部」且存在被折叠的条目时显示
      if (footBox) {
        var hidden = 0;
        if (state.cat === '全部' && !state.expanded) {
          RES_CATS.slice(1).forEach(function (c) {
            if (state.collapsedGroups[c]) return;
            var n = list.filter(function (p) { return p.cat === c; }).length;
            if (n > COLLAPSED_LIMIT) hidden += n - COLLAPSED_LIMIT;
          });
        }
        if (state.cat === '全部' && (hidden > 0 || state.expanded)) {
          footBox.innerHTML = '<button type="button" class="dash-res-foot-btn' + (state.expanded ? ' expanded' : '') +
            '" id="dash-res-expand">' + (state.expanded ? '收起' : '展开全部（还有 ' + hidden + ' 项）') + ICON_COLLAPSE + '</button>';
        } else {
          footBox.innerHTML = '';
        }
      }
    }

    function renderAll() {
      renderStats();
      renderCats();
      renderBody();
    }

    // ---- 事件绑定（委托）----
    if (catsBox) {
      catsBox.addEventListener('click', function (e) {
        var btn = e.target.closest('.dash-cat-tab');
        if (!btn) return;
        state.cat = btn.getAttribute('data-cat');
        state.expanded = false;
        renderCats();
        renderBody();
      });
    }

    body.addEventListener('click', function (e) {
      var tg = e.target.closest('[data-group-toggle]');
      if (tg) {
        var g = tg.getAttribute('data-group-toggle');
        state.collapsedGroups[g] = !state.collapsedGroups[g];
        renderBody();
      }
    });

    if (footBox) {
      footBox.addEventListener('click', function (e) {
        if (e.target.closest('#dash-res-expand')) {
          state.expanded = !state.expanded;
          renderBody();
        }
      });
    }

    if (searchInput) {
      // 仅在回车时触发搜索，不做实时搜索
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          state.keyword = searchInput.value;
          state.expanded = true;
          renderBody();
        }
      });
    }

    document.querySelectorAll('.dash-view-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.dash-view-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        state.view = btn.getAttribute('data-view') || 'card';
        renderBody();
      });
    });

    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        refreshBtn.style.opacity = '.5';
        setTimeout(function () {
          refreshBtn.style.opacity = '';
          stampNow();
          renderAll();
        }, 320);
      });
    }

    stampNow();
    renderAll();

    /* 响应「开通成功」跳转事件，刷新并高亮新产品 */
    document.addEventListener('res-refresh-needed', function (e) {
      var hlName = e.detail && e.detail.highlight;
      // 重置到全部分类
      state.cat = '全部';
      state.keyword = '';
      state.expanded = true;
      state.collapsedGroups = {};
      renderAll();

      if (!hlName) return;
      // 等 DOM 更新后找到对应卡片并高亮
      setTimeout(function () {
        var cards = body.querySelectorAll('.dash-res-card2');
        for (var i = 0; i < cards.length; i++) {
          var nameText = cards[i].querySelector('.dash-res-card2-name-text');
          if (nameText && nameText.textContent.trim() === hlName) {
            cards[i].classList.add('res-card-highlight');
            cards[i].scrollIntoView({ behavior: 'smooth', block: 'center' });
            // 高亮动画结束后自动移除 class
            setTimeout(function (el) {
              el.classList.remove('res-card-highlight');
            }, 2800, cards[i]);
            break;
          }
        }
      }, 120);
    });
  }

  /* ==========================================================
     更多产品：分类切换 → 筛选下方产品卡片
     ========================================================== */
  var MORE_CAT_ICON = {
    'Serverless': '<path d="M9 1.8L3.5 9h4l-1 5.2L12.5 7h-4l.5-5.2z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
    'API市场': '<circle cx="8" cy="8" r="5.8" stroke="currentColor" stroke-width="1.2"/><path d="M2.2 8h11.6M8 2.2c1.7 1.8 1.7 9.8 0 11.6M8 2.2c-1.7 1.8-1.7 9.8 0 11.6" stroke="currentColor" stroke-width="1.1"/>',
    'AI开发': '<rect x="3.5" y="3.5" width="9" height="9" rx="1.5" stroke="currentColor" stroke-width="1.2"/><path d="M6 1.8v1.7M10 1.8v1.7M6 12.5v1.7M10 12.5v1.7M1.8 6h1.7M1.8 10h1.7M12.5 6h1.7M12.5 10h1.7" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/><path d="M6.3 10l1.2-4h1l1.2 4M6.8 8.6h2.4" stroke="currentColor" stroke-width="1" stroke-linecap="round"/>',
    '智能体': '<rect x="3" y="5" width="10" height="7.5" rx="2" stroke="currentColor" stroke-width="1.2"/><path d="M8 2.5V5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><circle cx="6.2" cy="8.6" r="0.9" fill="currentColor"/><circle cx="9.8" cy="8.6" r="0.9" fill="currentColor"/>',
    '存储': '<rect x="2" y="4" width="12" height="8" rx="1.5" stroke="currentColor" stroke-width="1.2"/><path d="M2 8.5h12" stroke="currentColor" stroke-width="1.2"/><circle cx="4.6" cy="10.3" r="0.6" fill="currentColor"/>',
    '计算': '<rect x="2.5" y="2.5" width="11" height="4.5" rx="1" stroke="currentColor" stroke-width="1.2"/><rect x="2.5" y="9" width="11" height="4.5" rx="1" stroke="currentColor" stroke-width="1.2"/><circle cx="5" cy="4.75" r="0.6" fill="currentColor"/><circle cx="5" cy="11.25" r="0.6" fill="currentColor"/>',
    '数据库': '<ellipse cx="8" cy="4" rx="4.8" ry="1.8" stroke="currentColor" stroke-width="1.2"/><path d="M3.2 4v8c0 1 2.1 1.8 4.8 1.8s4.8-.8 4.8-1.8V4M3.2 8c0 1 2.1 1.8 4.8 1.8s4.8-.8 4.8-1.8" stroke="currentColor" stroke-width="1.2"/>',
    '视频云': '<rect x="2" y="3.5" width="12" height="9" rx="1.5" stroke="currentColor" stroke-width="1.2"/><path d="M6.8 6.2l3.2 1.8-3.2 1.8V6.2z" fill="currentColor"/>',
    '数智应用': '<path d="M2.5 13.5h11" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><rect x="3.5" y="8" width="2" height="4" stroke="currentColor" stroke-width="1.1"/><rect x="7" y="5" width="2" height="7" stroke="currentColor" stroke-width="1.1"/><rect x="10.5" y="2.5" width="2" height="9.5" stroke="currentColor" stroke-width="1.1"/>',
    '物联网': '<circle cx="8" cy="8" r="1.6" stroke="currentColor" stroke-width="1.2"/><circle cx="3.5" cy="3.5" r="1.3" stroke="currentColor" stroke-width="1.1"/><circle cx="12.5" cy="3.5" r="1.3" stroke="currentColor" stroke-width="1.1"/><circle cx="3.5" cy="12.5" r="1.3" stroke="currentColor" stroke-width="1.1"/><circle cx="12.5" cy="12.5" r="1.3" stroke="currentColor" stroke-width="1.1"/><path d="M4.5 4.5l2.3 2.3M11.5 4.5L9.2 6.8M4.5 11.5l2.3-2.3M11.5 11.5L9.2 9.2" stroke="currentColor" stroke-width="1.1"/>'
  };

  var ICON_STAR = '<svg viewBox="0 0 16 16" fill="none" width="14" height="14"><path d="M8 2l1.8 3.7 4 .6-2.9 2.8.7 4L8 11.2 4.4 13.1l.7-4L2.2 6.3l4-.6L8 2z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>';
  var ICON_DOC = '<svg viewBox="0 0 16 16" fill="none" width="14" height="14"><path d="M4 2h5.5L12.5 5v9H4V2z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="M6 7.5h4.5M6 10h4.5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>';

  /* 更多产品：分类顺序（排除「推荐」及无数据分类） */
  var MORE_CAT_ORDER = ['计算', '存储', '数据库', '视频云', 'Serverless', 'API市场', 'AI开发', '智能体', '数智应用', '物联网'];

  function initMoreProducts() {
    var tabsBox = $('dash-more-tabs');
    var body = $('dash-more-body');
    var footBox = $('dash-more-foot');
    var searchInput = $('dash-more-search');
    if (!tabsBox || !body) return;

    var current = '全部';
    var keyword = '';
    var expanded = false;
    var collapsedGroups = {};
    var MORE_COLLAPSED_LIMIT = 5;

    function match(p) {
      if (current !== '全部') {
        if (current === '推荐') { if (!p.rec) return false; }
        else if (p.cat !== current) return false;
      }
      var kw = keyword.trim().toLowerCase();
      if (kw && p.name.toLowerCase().indexOf(kw) < 0) return false;
      return true;
    }

    function moreCardHtml(p) {
      var glyph = MORE_CAT_ICON[p.cat] || MORE_CAT_ICON['计算'];
      return '<a class="dash-more-card" href="javascript:void(0)">' +
        '<span class="dash-more-icon"><svg viewBox="0 0 16 16" fill="none" width="16" height="16">' + glyph + '</svg></span>' +
        '<span class="dash-more-info">' +
          '<span class="dash-more-name-row">' +
            '<span class="dash-more-name" title="' + escapeHtml(p.name) + '">' + escapeHtml(p.name) + '</span>' +
            '<span class="dash-more-acts">' +
              '<span class="dash-more-act" title="收藏">' + ICON_STAR + '</span>' +
              '<span class="dash-more-act" title="产品文档">' + ICON_DOC + '</span>' +
            '</span>' +
          '</span>' +
          '<span class="dash-more-desc" title="' + escapeHtml(p.desc) + '">' + escapeHtml(p.desc) + '</span>' +
          '<span class="dash-more-open">立即开通 &gt;</span>' +
        '</span>' +
        '</a>';
    }

    /* 分类分组（复用资源概览的分组 HTML 结构） */
    function moreGroupHtml(cat, items) {
      var collapsed = !!collapsedGroups[cat];
      var shown = items;
      if (!collapsed && !expanded && current === '全部' && items.length > MORE_COLLAPSED_LIMIT) {
        shown = items.slice(0, MORE_COLLAPSED_LIMIT);
      }
      var more = items.length - shown.length;
      return '<div class="dash-res-group" data-group="' + escapeHtml(cat) + '">' +
        '<div class="dash-res-group-hd">' +
        '<span class="dash-group-name">' + escapeHtml(cat) +
        '<span class="dash-cat-badge">' + items.length + '</span></span>' +
        '<button type="button" class="dash-group-toggle' + (collapsed ? ' collapsed' : '') +
        '" data-group-toggle="' + escapeHtml(cat) + '">' + (collapsed ? '展开' : '收起') + ICON_COLLAPSE + '</button>' +
        '</div>' +
        (collapsed ? '' : '<div class="dash-more-grid">' + shown.map(moreCardHtml).join('') + '</div>' +
          (more > 0 ? '<div class="dash-res-foot"><span class="dash-res-updated">该分类还有 ' + more + ' 项，点击下方「展开全部」查看</span></div>' : '')) +
        '</div>';
    }

    function render() {
      var list = MORE_PRODUCTS.filter(match);

      if (!list.length) {
        body.innerHTML = '<div class="dash-res-empty dash-more-empty">该分类下暂无待开通产品</div>';
        if (footBox) footBox.innerHTML = '';
        return;
      }

      if (current === '全部') {
        // 按分类分组，逻辑同资源概览模块
        var html = '';
        MORE_CAT_ORDER.forEach(function (c) {
          var items = list.filter(function (p) { return p.cat === c; });
          if (items.length) html += moreGroupHtml(c, items);
        });
        body.innerHTML = html;
      } else {
        // 非全部：平铺所有卡片
        body.innerHTML = '<div class="dash-more-grid">' + list.map(moreCardHtml).join('') + '</div>';
      }

      // footer：仅在「全部」且存在被折叠的条目时显示展开/收起按钮
      if (footBox) {
        var hidden = 0;
        if (current === '全部' && !expanded) {
          MORE_CAT_ORDER.forEach(function (c) {
            if (collapsedGroups[c]) return;
            var n = list.filter(function (p) { return p.cat === c; }).length;
            if (n > MORE_COLLAPSED_LIMIT) hidden += n - MORE_COLLAPSED_LIMIT;
          });
        }
        if (current === '全部' && (hidden > 0 || expanded)) {
          footBox.innerHTML = '<button type="button" class="dash-res-foot-btn' + (expanded ? ' expanded' : '') +
            '" id="dash-more-expand">' + (expanded ? '收起' : '展开全部（还有 ' + hidden + ' 项）') + ICON_COLLAPSE + '</button>';
        } else {
          footBox.innerHTML = '';
        }
      }
    }

    tabsBox.addEventListener('click', function (e) {
      var btn = e.target.closest('.dash-tab');
      if (!btn) return;
      current = btn.getAttribute('data-cat') || '全部';
      expanded = false;
      collapsedGroups = {};
      tabsBox.querySelectorAll('.dash-tab').forEach(function (t) {
        var on = t === btn;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      render();
    });

    /* 分组折叠按钮点击 */
    body.addEventListener('click', function (e) {
      var tg = e.target.closest('[data-group-toggle]');
      if (tg) {
        var g = tg.getAttribute('data-group-toggle');
        collapsedGroups[g] = !collapsedGroups[g];
        render();
        return;
      }
      
      /* 立即开通按钮点击 */
      var openBtn = e.target.closest('.dash-more-open');
      if (openBtn) {
        var card = openBtn.closest('.dash-more-card');
        if (card) {
          var nameEl = card.querySelector('.dash-more-name');
          var productName = nameEl ? nameEl.textContent.trim() : '';
          if (productName) {
            handleProductOpen(productName);
          }
        }
      }
    });

    /* 展开/收起全部 */
    if (footBox) {
      footBox.addEventListener('click', function (e) {
        if (e.target.closest('#dash-more-expand')) {
          expanded = !expanded;
          render();
        }
      });
    }

    if (searchInput) {
      // 仅在回车时触发搜索，不做实时搜索；搜索时自动展开
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          keyword = searchInput.value;
          expanded = true;
          collapsedGroups = {};
          render();
        }
      });
    }

    render();
  }

  /* ==========================================================
     立即开通：toast 提示 + 跳转资源概览高亮
     ========================================================== */
  function handleProductOpen(productName) {
    // 1. 将产品添加到资源概览数据（找到对应的 MORE_PRODUCTS 条目）
    var mp = null;
    for (var i = 0; i < MORE_PRODUCTS.length; i++) {
      if (MORE_PRODUCTS[i].name === productName) { mp = MORE_PRODUCTS[i]; break; }
    }
    // 检查是否已在资源概览中
    var alreadyInRes = false;
    for (var j = 0; j < RES_PRODUCTS.length; j++) {
      if (RES_PRODUCTS[j].name === productName) { alreadyInRes = true; break; }
    }
    if (!alreadyInRes && mp) {
      RES_PRODUCTS.push({
        name: mp.name,
        abbr: mp.name.replace(/^.*?\s/, '').slice(0, 3).toUpperCase(),
        cat: mp.cat,
        count: 0,
        unit: '个',
        desc: mp.desc
      });
    }

    // 2. Toast 提示
    toast('开通成功');

    // 3. 切换到资源概览 tab
    var paneTabs = $('dash-pane-tabs');
    var section = document.getElementById('dash-res-section');
    if (paneTabs && section) {
      paneTabs.querySelectorAll('.dash-pane-tab').forEach(function (t) {
        var on = t.getAttribute('data-pane') === 'res';
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      section.querySelectorAll('.dash-pane').forEach(function (p) {
        p.hidden = p.getAttribute('data-pane') !== 'res';
      });
      section.querySelectorAll('[data-pane-actions]').forEach(function (a) {
        a.hidden = a.getAttribute('data-pane-actions') !== 'res';
      });
    }

    // 4. 重置资源概览状态到「全部」并重新渲染（含新产品）
    var resBody = $('dash-res-body');
    var resCats = $('dash-res-cats');
    var resfoot = $('dash-res-foot');
    var resTip  = $('dash-res-tip');

    // 重新执行渲染（复用全局已初始化的渲染函数）
    // 通过触发一个自定义事件通知资源概览模块刷新
    document.dispatchEvent(new CustomEvent('res-refresh-needed', { detail: { highlight: productName } }));

    // 5. 滚动到资源概览区域
    if (section) {
      setTimeout(function () {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }

  /* ==========================================================
     产品与资源：一级 Tab（资源概览 / 更多产品）
     ========================================================== */
  function initPaneTabs() {
    var tabsBox = $('dash-pane-tabs');
    if (!tabsBox) return;
    var section = document.getElementById('dash-res-section');
    if (!section) return;

    function activate(name) {
      tabsBox.querySelectorAll('.dash-pane-tab').forEach(function (t) {
        var on = t.getAttribute('data-pane') === name;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      section.querySelectorAll('.dash-pane').forEach(function (p) {
        p.hidden = p.getAttribute('data-pane') !== name;
      });
      section.querySelectorAll('[data-pane-actions]').forEach(function (a) {
        a.hidden = a.getAttribute('data-pane-actions') !== name;
      });
    }

    tabsBox.addEventListener('click', function (e) {
      var btn = e.target.closest('.dash-pane-tab');
      if (!btn) return;
      activate(btn.getAttribute('data-pane') || 'res');
    });

    activate('res');
  }

  /* ==========================================================
     分类布局方案切换 + 吸顶状态检测
     方案1（h）：分类横排，滚动时吸顶
     方案2（v）：分类纵向排列在左侧，卡片在右侧
     ========================================================== */
  function initSchemeSwitch() {
    var box = $('dash-scheme-switch');
    var wrap = $('dash-more-wrap');
    var dashPage = $('dashboard-page');
    if (!box || !wrap || !dashPage) return;

    // 悬浮框仅在总览页可见时展示
    function syncVisible() { box.hidden = !!dashPage.hidden; }
    syncVisible();
    // 总览页由 hidden 属性切换，用 MutationObserver 跟随
    if (window.MutationObserver) {
      new MutationObserver(syncVisible).observe(dashPage, {
        attributes: true, attributeFilter: ['hidden']
      });
    }

    box.addEventListener('click', function (e) {
      var btn = e.target.closest('.dash-scheme-btn');
      if (!btn) return;
      var scheme = btn.getAttribute('data-scheme') || 'h';

      // 同步更多产品区和资源概览区的布局属性
      wrap.setAttribute('data-layout', scheme);
      var morePane = document.querySelector('.dash-pane[data-pane="more"]');
      if (morePane) morePane.setAttribute('data-layout', scheme);
      var resPane = document.querySelector('.dash-pane[data-pane="res"]');
      if (resPane) resPane.setAttribute('data-layout', scheme);

      // 在外层页面容器上标记当前方案
      dashPage.setAttribute('data-scheme', scheme);

      box.querySelectorAll('.dash-scheme-btn').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      // 切换后回到分类行位置，便于直接对比
      var tabs = $('dash-more-tabs');
      if (tabs && !dashPage.hidden) {
        tabs.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });

    // 吸顶投影：sticky 元素贴住容器顶部时加 is-stuck
    var stickies = [$('dash-more-tabs')];
    var toolbar = document.querySelector('.dash-pane[data-pane="res"] .dash-res-toolbar');
    if (toolbar) stickies.push(toolbar);

    function syncStuck() {
      stickies.forEach(function (el) {
        if (!el || el.offsetParent === null) return;
        // 容器顶部为 0，元素 top 贴到 0 即为吸顶
        var top = el.getBoundingClientRect().top;
        var pageTop = dashPage.getBoundingClientRect().top;
        el.classList.toggle('is-stuck', top - pageTop <= 1);
      });
    }
    dashPage.addEventListener('scroll', syncStuck, { passive: true });
    syncStuck();
  }

  // 资源概览的分类工具栏同样启用吸顶，并初始化布局属性（默认横向）
  (function markResSticky() {
    var pane = document.querySelector('.dash-pane[data-pane="res"]');
    if (!pane) return;
    pane.classList.add('dash-res-pane-sticky');
    if (!pane.getAttribute('data-layout')) pane.setAttribute('data-layout', 'h');
  })();

  // 账号绑定的手机号及密码：账户信息页写入，官网第二登录读取手机号
  var phoneBinding = { phone: '', pwd: '' };

  /* ==========================================================
     退出登录：展示官网首页；点「控制台」/「登录」返回控制台
     ========================================================== */
  function initSitePage() {
    var page = $('site-page');
    var logout = $('ud-logout');
    if (!page || !logout) return;

    var slides = page.querySelectorAll('.site-slide');
    var dots = page.querySelectorAll('.site-dot');
    var cur = 0;
    var timer = null;

    function go(i) {
      cur = (i + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle('is-active', k === cur); });
      dots.forEach(function (d, k) { d.classList.toggle('is-active', k === cur); });
    }
    function start() { stop(); timer = setInterval(function () { go(cur + 1); }, 4000); }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }

    dots.forEach(function (d, k) {
      d.addEventListener('click', function () { go(k); start(); });
    });

    logout.addEventListener('click', function (e) {
      e.preventDefault();
      if (document.activeElement) document.activeElement.blur();
      page.hidden = false;
      page.scrollTop = 0;
      document.body.style.overflow = 'hidden';
      go(0);
      start();
    });

    function backToConsole(e) {
      if (e) e.preventDefault();
      stop();
      toggleLoginMenu(false);
      closeSlPage();
      page.hidden = true;
      document.body.style.overflow = '';
    }
    var consoleLink = $('site-console');
    var loginBtn = $('site-login');
    if (consoleLink) consoleLink.addEventListener('click', backToConsole);
    if (loginBtn) loginBtn.addEventListener('click', backToConsole);

    /* ---------- 登录下拉：更多登录方式 ---------- */
    var loginWrap = $('site-login-wrap');
    var loginArrow = $('site-login-arrow');
    var loginMenu = $('site-login-menu');

    function toggleLoginMenu(open) {
      loginMenu.hidden = !open;
      loginWrap.classList.toggle('is-open', open);
      loginArrow.setAttribute('aria-expanded', String(open));
    }
    loginArrow.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleLoginMenu(loginMenu.hidden);
    });
    document.addEventListener('click', function (e) {
      if (!loginMenu.hidden && !loginWrap.contains(e.target)) toggleLoginMenu(false);
    });

    /* ---------- 手机号登录（第二登录方式） ---------- */
    var PHONE_RE = /^1[3-9]\d{9}$/;
    var HINT_DEFAULT = '验证码将发送至上方手机号，60 秒后可重新获取。';
    var slPage = $('sl-page');
    var slPhone = $('sl-phone');
    var slCode = $('sl-code');
    var slCodeBtn = $('sl-code-btn');
    var slErrPhone = $('sl-phone-error');
    var slErrCode = $('sl-code-error');
    var slHint = $('sl-code-hint');
    var slSentCode = null;         // 最近一次下发的验证码
    var slSentPhone = null;        // 验证码对应的手机号
    var slCountdown = 0;
    var slTimer = null;

    function maskPhone(p) { return p.slice(0, 3) + '****' + p.slice(7); }

    function setErr(input, errEl, msg) {
      errEl.textContent = msg || '';
      errEl.hidden = !msg;
      input.classList.toggle('is-error', !!msg);
    }

    function renderSlCodeBtn() {
      if (slCountdown > 0) {
        slCodeBtn.disabled = true;
        slCodeBtn.textContent = slCountdown + 's 后重新获取';
      } else {
        slCodeBtn.disabled = false;
        slCodeBtn.textContent = slSentCode ? '重新获取' : '获取验证码';
      }
    }

    function startSlCountdown() {
      slCountdown = 60;
      renderSlCodeBtn();
      clearInterval(slTimer);
      slTimer = setInterval(function () {
        slCountdown--;
        renderSlCodeBtn();
        if (slCountdown <= 0) clearInterval(slTimer);
      }, 1000);
    }

    function validateSlPhone() {
      var v = slPhone.value.trim();
      if (!v) { setErr(slPhone, slErrPhone, '请输入手机号'); return false; }
      if (!PHONE_RE.test(v)) { setErr(slPhone, slErrPhone, '请输入正确的11位手机号'); return false; }
      setErr(slPhone, slErrPhone, '');
      return true;
    }

    function openSlPage() {
      slPhone.value = '';
      slCode.value = '';
      setErr(slPhone, slErrPhone, '');
      setErr(slCode, slErrCode, '');
      slHint.textContent = HINT_DEFAULT;
      renderSlCodeBtn(); // 倒计时跨弹框保留，防止关闭重开绕过 60s 限制
      slPage.hidden = false;
      setTimeout(function () { slPhone.focus(); }, 0);
    }
    function closeSlPage() { slPage.hidden = true; }

    // 仅允许输入数字
    [slPhone, slCode].forEach(function (inp) {
      inp.addEventListener('input', function () {
        var clean = inp.value.replace(/\D/g, '');
        if (clean !== inp.value) inp.value = clean;
      });
    });
    slPhone.addEventListener('blur', function () { if (slPhone.value) validateSlPhone(); });
    slPhone.addEventListener('input', function () { if (!slErrPhone.hidden) validateSlPhone(); });
    slCode.addEventListener('input', function () { if (!slErrCode.hidden) setErr(slCode, slErrCode, ''); });

    slCodeBtn.addEventListener('click', function () {
      if (slCountdown > 0 || !validateSlPhone()) return;
      // 原型模拟：生成 6 位验证码并在提示区展示（真实环境由短信下发）
      slSentCode = String(Math.floor(100000 + Math.random() * 900000));
      slSentPhone = slPhone.value.trim();
      startSlCountdown();
      slHint.textContent = '验证码已发送至 ' + maskPhone(slSentPhone) + '（演示验证码：' + slSentCode + '）';
      slCode.focus();
    });

    $('sl-confirm').addEventListener('click', function () {
      var okPhone = validateSlPhone();
      if (!okPhone) return;
      var phone = slPhone.value.trim();
      var code = slCode.value.trim();
      if (!code) { setErr(slCode, slErrCode, '请输入短信验证码'); return; }
      if (!slSentCode) { setErr(slCode, slErrCode, '请先获取验证码'); return; }
      if (phone !== slSentPhone) { setErr(slCode, slErrCode, '手机号与验证码不匹配，请重新获取验证码'); return; }
      if (code !== slSentCode) { setErr(slCode, slErrCode, '验证码错误，请重新输入'); return; }
      // 两项认证：手机号已绑定 + 验证码正确
      if (phone !== phoneBinding.phone) { setErr(slPhone, slErrPhone, '该手机号未绑定当前账号，请使用已绑定手机号登录'); return; }
      slSentCode = slSentPhone = null; // 验证码一次性使用
      backToConsole();
      toast('第二登录成功');
    });

    $('site-login-phone').addEventListener('click', function (e) {
      e.preventDefault();
      toggleLoginMenu(false);
      openSlPage();
    });
    $('sl-cancel').addEventListener('click', closeSlPage);
    $('sl-close').addEventListener('click', closeSlPage);
  }

  /* ==========================================================
     用户中心 · 账户信息页：头像下拉「个人信息」进入
     ========================================================== */
  function initProfilePage() {
    var page = $('profile-page');
    var entry = $('ud-profile');
    var dashPage = $('dashboard-page');
    if (!page || !entry) return;

    function openProfile(tabKey) {
      hidePages('ecs-page', 'ticket-page', 'org-page', 'agent-wb-page');
      switchProfileTab(typeof tabKey === 'string' ? tabKey : 'account');
      // 总览页打开时先收起，避免两层叠加
      if (dashPage && !dashPage.hidden) {
        document.querySelectorAll('.nav-btn').forEach(function (b) {
          if (b.textContent.indexOf('工作台总览') > -1) b.click();
        });
      }
      page.hidden = false;
      page.scrollTop = 0;
      // 失焦以收起 :focus-within 触发的下拉框
      if (document.activeElement) document.activeElement.blur();
    }

    entry.addEventListener('click', function (e) {
      e.preventDefault();
      openProfile();
    });

    /* ---------- 手机绑定 ---------- */
    var boundPhone = '';           // 当前已绑定手机号，空表示未绑定
    var sentCode = null;           // 最近一次下发的验证码
    var sentPhone = null;          // 验证码对应的手机号
    var countdown = 0;
    var countdownTimer = null;
    var PHONE_RE = /^1[3-9]\d{9}$/;

    var remind = $('phone-remind');
    var phoneVal = $('pf-phone-val');
    var phoneEdit = $('pf-phone-edit');
    var phoneEditLabel = $('pf-phone-edit-label');
    var secondVal = $('pf-second-val');
    var secondEdit = $('pf-second-edit');
    var secondEditIco = $('pf-second-edit-ico');
    var secondResetIco = $('pf-second-reset-ico');
    var secondEditLabel = $('pf-second-edit-label');
    var mask = $('phone-mask');
    var inPhone = $('phone-input');
    var inOldPwd = $('phone-oldpwd');
    var inPwd = $('phone-pwd');
    var pwdLabel = $('phone-pwd-label');
    var inCode = $('phone-code');
    var codeBtn = $('phone-code-btn');
    var oldPwdRow = $('phone-oldpwd-row');
    var oldPwdHintRow = $('phone-oldpwd-hint-row');
    var pwdRow = $('phone-pwd-row');
    var pwdHintRow = $('phone-pwd-hint-row');
    var phoneConfirm = $('phone-confirm');
    var errPhone = $('phone-input-error');
    var errOldPwd = $('phone-oldpwd-error');
    var errPwd = $('phone-pwd-error');
    var errCode = $('phone-code-error');
    var modalMode = 'bind';        // bind：手机绑定；second：第二登录设置；reset：重置第二登录密码
    var PWD_RULE_TIP = '密码不少于8位，须同时包含大写字母、小写字母和数字';

    // 修改手机号弹窗：第一步验证原手机号，第二步绑定新手机号
    var chMask = $('phone-change-mask');
    var chOldPhone = $('pc-old-phone');
    var chOldCode = $('pc-old-code');
    var chOldCodeBtn = $('pc-old-code-btn');
    var chOldCodeErr = $('pc-old-code-error');
    var chOldCodeHint = $('pc-old-code-hint');
    var chNewPhone = $('pc-new-phone');
    var chNewPhoneErr = $('pc-new-phone-error');
    var chNewCode = $('pc-new-code');
    var chNewCodeBtn = $('pc-new-code-btn');
    var chNewCodeErr = $('pc-new-code-error');
    var chNewCodeHint = $('pc-new-code-hint');
    var chStep1 = $('phone-change-step1');
    var chStep2 = $('phone-change-step2');
    var chSteps = $('phone-change-steps');
    var chConfirm = $('phone-change-confirm');
    var chPrev = $('phone-change-prev');
    var chStep = 1;
    var chOldSentCode = null;
    var chOldCountdown = 0;
    var chOldTimer = null;
    var chNewSentCode = null;
    var chNewSentPhone = null;
    var chNewCountdown = 0;
    var chNewTimer = null;
    var CH_OLD_HINT = '验证码将发送至原手机号，60 秒后可重新获取。';
    var CH_NEW_HINT = '验证码将发送至新手机号，60 秒后可重新获取。';

    function maskPhone(p) { return p.slice(0, 3) + '****' + p.slice(7); }

    function genSmsCode() {
      return String(Math.floor(100000 + Math.random() * 900000));
    }

    function checkPwdRule(v) {
      return v.length >= 8 && /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v);
    }

    function syncPhoneState() {
      var bound = !!boundPhone;
      if (remind) remind.hidden = bound;
      phoneVal.textContent = bound ? maskPhone(boundPhone) : '暂无绑定';
      phoneVal.classList.toggle('is-empty', !bound);
      if (phoneEditLabel) phoneEditLabel.textContent = bound ? '修改' : '编辑';
      phoneEdit.setAttribute('aria-label', bound ? '修改手机号' : '绑定手机号');
    }

    function syncSecondState() {
      var on = !!phoneBinding.pwd;
      secondVal.textContent = on ? '已设置' : '未设置';
      secondVal.classList.toggle('is-empty', !on);
      secondEditLabel.textContent = on ? '重置密码' : '编辑';
      // SVG 元素没有 HTMLElement.hidden 反射，需直接操作属性
      if (on) {
        secondEditIco.setAttribute('hidden', '');
        secondResetIco.removeAttribute('hidden');
      } else {
        secondEditIco.removeAttribute('hidden');
        secondResetIco.setAttribute('hidden', '');
      }
      secondEdit.setAttribute('aria-label', on ? '重置第二登录密码' : '设置第二登录');
    }

    function setErr(input, errEl, msg) {
      errEl.textContent = msg || '';
      errEl.hidden = !msg;
      input.classList.toggle('is-error', !!msg);
    }

    function renderCodeBtn() {
      if (countdown > 0) {
        codeBtn.disabled = true;
        codeBtn.textContent = countdown + 's 后重新获取';
      } else {
        codeBtn.disabled = false;
        codeBtn.textContent = sentCode ? '重新获取' : '获取验证码';
      }
    }

    function startCountdown() {
      countdown = 60;
      renderCodeBtn();
      clearInterval(countdownTimer);
      countdownTimer = setInterval(function () {
        countdown--;
        renderCodeBtn();
        if (countdown <= 0) clearInterval(countdownTimer);
      }, 1000);
    }

    function validatePhone() {
      var v = inPhone.value.trim();
      if (!v) { setErr(inPhone, errPhone, '请输入手机号'); return false; }
      if (!PHONE_RE.test(v)) { setErr(inPhone, errPhone, '请输入正确的11位手机号'); return false; }
      if (v === boundPhone && modalMode === 'bind') { setErr(inPhone, errPhone, '该手机号已绑定当前账号'); return false; }
      setErr(inPhone, errPhone, '');
      return true;
    }

    function validatePwd() {
      var v = inPwd.value;
      if (!v) { setErr(inPwd, errPwd, modalMode === 'reset' ? '请设置新密码' : '请设置密码'); return false; }
      if (!checkPwdRule(v)) { setErr(inPwd, errPwd, PWD_RULE_TIP); return false; }
      if (modalMode === 'reset' && inOldPwd.value && v === inOldPwd.value) { setErr(inPwd, errPwd, '新密码不能与旧密码相同'); return false; }
      setErr(inPwd, errPwd, '');
      return true;
    }

    function validateOldPwd() {
      var v = inOldPwd.value;
      if (!v) { setErr(inOldPwd, errOldPwd, '请输入旧密码'); return false; }
      if (v !== phoneBinding.pwd) { setErr(inOldPwd, errOldPwd, '旧密码错误，请重新输入'); return false; }
      setErr(inOldPwd, errOldPwd, '');
      return true;
    }

    function openPhoneModal(mode) {
      var isReset = mode === 'reset';
      modalMode = isReset ? 'reset' : (mode === 'second' ? 'second' : 'bind');
      var isSecond = modalMode === 'second';
      var isPwdMode = isSecond || isReset;
      var phoneLocked = isPwdMode && !!boundPhone;
      $('phone-modal-title').textContent = isReset
        ? '重置第二登录密码'
        : (isSecond ? '第二登录设置' : (boundPhone ? '修改手机号' : '绑定手机号'));
      oldPwdRow.hidden = oldPwdHintRow.hidden = !isReset;
      pwdRow.hidden = !isPwdMode;
      pwdHintRow.hidden = isPwdMode;
      pwdLabel.textContent = isReset ? '新密码' : '密码';
      inPwd.placeholder = isReset ? '请设置新的第二登录密码' : '请设置第二登录密码';
      phoneConfirm.textContent = isPwdMode ? '确定' : '确定绑定';
      inPhone.value = phoneLocked ? boundPhone : '';
      inPhone.readOnly = phoneLocked;
      inOldPwd.value = '';
      inPwd.value = '';
      inCode.value = '';
      setErr(inPhone, errPhone, '');
      setErr(inOldPwd, errOldPwd, '');
      setErr(inPwd, errPwd, '');
      setErr(inCode, errCode, '');
      renderCodeBtn(); // 倒计时跨弹框保留，防止关闭重开绕过 60s 限制
      mask.hidden = false;
      setTimeout(function () {
        (phoneLocked ? (isReset ? inOldPwd : inPwd) : inPhone).focus();
      }, 0);
    }
    function closePhoneModal() { mask.hidden = true; }

    // 仅允许输入数字
    [inPhone, inCode].forEach(function (inp) {
      inp.addEventListener('input', function () {
        var clean = inp.value.replace(/\D/g, '');
        if (clean !== inp.value) inp.value = clean;
      });
    });
    inPhone.addEventListener('blur', function () { if (inPhone.value) validatePhone(); });
    inPhone.addEventListener('input', function () { if (!errPhone.hidden) validatePhone(); });
    inPwd.addEventListener('blur', function () { if (inPwd.value) validatePwd(); });
    inPwd.addEventListener('input', function () { if (!errPwd.hidden) validatePwd(); });
    inOldPwd.addEventListener('blur', function () { if (inOldPwd.value) validateOldPwd(); });
    inOldPwd.addEventListener('input', function () {
      if (!errOldPwd.hidden) validateOldPwd();
      if (!errPwd.hidden) {
        if (inPwd.value && modalMode === 'reset') validatePwd();
        else setErr(inPwd, errPwd, '');
      }
    });
    inCode.addEventListener('input', function () { if (!errCode.hidden) setErr(inCode, errCode, ''); });

    codeBtn.addEventListener('click', function () {
      if (countdown > 0 || !validatePhone()) return;
      // 原型模拟：生成 6 位验证码并通过 toast 告知（真实环境由短信下发）
      sentCode = String(Math.floor(100000 + Math.random() * 900000));
      sentPhone = inPhone.value.trim();
      startCountdown();
      toast('验证码已发送至 ' + maskPhone(sentPhone) + '（演示验证码：' + sentCode + '）');
      inCode.focus();
    });

    $('phone-confirm').addEventListener('click', function () {
      var isReset = modalMode === 'reset';
      var isSecond = modalMode === 'second' || isReset;
      var okPhone = validatePhone();
      var okOldPwd = modalMode === 'reset' ? validateOldPwd() : true;
      var okPwd = isSecond ? validatePwd() : true;
      if (!okPhone || !okOldPwd || !okPwd) return;
      var phone = inPhone.value.trim();
      var code = inCode.value.trim();
      if (!code) { setErr(inCode, errCode, '请输入短信验证码'); return; }
      if (!sentCode) { setErr(inCode, errCode, '请先获取验证码'); return; }
      if (phone !== sentPhone) { setErr(inCode, errCode, '手机号与验证码不匹配，请重新获取验证码'); return; }
      if (code !== sentCode) { setErr(inCode, errCode, '验证码错误，请重新输入'); return; }
      if (isSecond) {
        if (phone !== boundPhone) {
          boundPhone = phone;
          phoneBinding.phone = phone; // 未绑定时在第二登录设置中一并绑定手机号
        }
        phoneBinding.pwd = inPwd.value;
      } else {
        boundPhone = phone;
        phoneBinding.phone = phone; // 同步给官网第二登录
      }
      sentCode = sentPhone = null; // 验证码一次性使用
      countdown = 0;               // 本次验证已通过，下一次设置可立即重新获取验证码
      clearInterval(countdownTimer);
      renderCodeBtn();
      syncPhoneState();
      syncSecondState();
      closePhoneModal();
      toast(isReset ? '第二登录密码重置成功' : (isSecond ? '第二登录设置成功' : '手机号绑定成功'));
    });

    /* ---------- 修改手机号：先验证原手机号，再绑定新手机号 ---------- */
    function renderChCodeBtn(btn, cd, sent) {
      if (cd > 0) {
        btn.disabled = true;
        btn.textContent = cd + 's 后重新获取';
      } else {
        btn.disabled = false;
        btn.textContent = sent ? '重新获取' : '获取验证码';
      }
    }

    function startChCountdown(which) {
      var isOld = which === 'old';
      var btn = isOld ? chOldCodeBtn : chNewCodeBtn;
      clearInterval(isOld ? chOldTimer : chNewTimer);
      var timer = setInterval(function () {
        if (isOld) {
          chOldCountdown--;
          renderChCodeBtn(btn, chOldCountdown, !!chOldSentCode);
          if (chOldCountdown <= 0) clearInterval(chOldTimer);
        } else {
          chNewCountdown--;
          renderChCodeBtn(btn, chNewCountdown, !!chNewSentCode);
          if (chNewCountdown <= 0) clearInterval(chNewTimer);
        }
      }, 1000);
      if (isOld) chOldTimer = timer;
      else chNewTimer = timer;
    }

    function resetChangeOldStep() {
      clearInterval(chOldTimer);
      chOldTimer = null;
      chOldCountdown = 0;
      chOldSentCode = null;
      chOldCode.value = '';
      setErr(chOldCode, chOldCodeErr, '');
      chOldCodeHint.textContent = CH_OLD_HINT;
      renderChCodeBtn(chOldCodeBtn, 0, false);
    }

    function resetChangeNewStep() {
      clearInterval(chNewTimer);
      chNewTimer = null;
      chNewCountdown = 0;
      chNewSentCode = null;
      chNewSentPhone = null;
      chNewPhone.value = '';
      chNewCode.value = '';
      setErr(chNewPhone, chNewPhoneErr, '');
      setErr(chNewCode, chNewCodeErr, '');
      chNewCodeHint.textContent = CH_NEW_HINT;
      renderChCodeBtn(chNewCodeBtn, 0, false);
    }

    function showChangeStep(step) {
      chStep = step;
      chStep1.hidden = step !== 1;
      chStep2.hidden = step !== 2;
      chSteps.querySelectorAll('.phone-step').forEach(function (el) {
        var n = parseInt(el.getAttribute('data-step'), 10);
        el.classList.toggle('is-active', n === step);
        el.classList.toggle('is-done', n < step);
      });
      chPrev.hidden = step !== 2;
      chConfirm.textContent = step === 1 ? '下一步' : '确定修改';
    }

    function resetChangeModal() {
      resetChangeOldStep();
      resetChangeNewStep();
      chOldPhone.value = boundPhone ? maskPhone(boundPhone) : '';
      chOldCodeHint.textContent = boundPhone
        ? '验证码将发送至原手机号 ' + maskPhone(boundPhone) + '，60 秒后可重新获取。'
        : CH_OLD_HINT;
      showChangeStep(1);
    }

    function openPhoneChangeModal() {
      if (!boundPhone) { openPhoneModal('bind'); return; }
      resetChangeModal();
      chMask.hidden = false;
      setTimeout(function () { chOldCode.focus(); }, 0);
    }

    function closePhoneChangeModal() {
      clearInterval(chOldTimer);
      clearInterval(chNewTimer);
      chOldTimer = chNewTimer = null;
      chOldCountdown = chNewCountdown = 0;
      chOldSentCode = chNewSentCode = chNewSentPhone = null;
      chMask.hidden = true;
    }

    function validateNewPhone() {
      var v = chNewPhone.value.trim();
      if (!v) { setErr(chNewPhone, chNewPhoneErr, '请输入新手机号'); return false; }
      if (!PHONE_RE.test(v)) { setErr(chNewPhone, chNewPhoneErr, '请输入正确的11位手机号'); return false; }
      if (v === boundPhone) { setErr(chNewPhone, chNewPhoneErr, '新手机号不能与原手机号相同'); return false; }
      setErr(chNewPhone, chNewPhoneErr, '');
      return true;
    }

    // 仅允许输入数字
    [chOldCode, chNewPhone, chNewCode].forEach(function (inp) {
      inp.addEventListener('input', function () {
        var clean = inp.value.replace(/\D/g, '');
        if (clean !== inp.value) inp.value = clean;
      });
    });
    chOldCode.addEventListener('input', function () { if (!chOldCodeErr.hidden) setErr(chOldCode, chOldCodeErr, ''); });
    chNewPhone.addEventListener('blur', function () { if (chNewPhone.value) validateNewPhone(); });
    chNewPhone.addEventListener('input', function () {
      if (!chNewPhoneErr.hidden) validateNewPhone();
      if (!chNewCodeErr.hidden) setErr(chNewCode, chNewCodeErr, '');
    });
    chNewCode.addEventListener('input', function () { if (!chNewCodeErr.hidden) setErr(chNewCode, chNewCodeErr, ''); });

    chOldCodeBtn.addEventListener('click', function () {
      if (chOldCountdown > 0 || !boundPhone) return;
      // 原型模拟：生成 6 位验证码并通过 toast 告知（真实环境由短信下发至原手机号）
      chOldSentCode = genSmsCode();
      chOldCountdown = 60;
      renderChCodeBtn(chOldCodeBtn, chOldCountdown, true);
      startChCountdown('old');
      toast('验证码已发送至 ' + maskPhone(boundPhone) + '（演示验证码：' + chOldSentCode + '）');
      chOldCode.focus();
    });

    chNewCodeBtn.addEventListener('click', function () {
      if (chNewCountdown > 0 || !validateNewPhone()) return;
      chNewSentPhone = chNewPhone.value.trim();
      chNewSentCode = genSmsCode();
      chNewCountdown = 60;
      renderChCodeBtn(chNewCodeBtn, chNewCountdown, true);
      startChCountdown('new');
      toast('验证码已发送至 ' + maskPhone(chNewSentPhone) + '（演示验证码：' + chNewSentCode + '）');
      chNewCode.focus();
    });

    chConfirm.addEventListener('click', function () {
      if (chStep === 1) {
        if (!boundPhone) return;
        var oldCode = chOldCode.value.trim();
        if (!oldCode) { setErr(chOldCode, chOldCodeErr, '请输入短信验证码'); return; }
        if (!chOldSentCode) { setErr(chOldCode, chOldCodeErr, '请先获取验证码'); return; }
        if (oldCode !== chOldSentCode) { setErr(chOldCode, chOldCodeErr, '验证码错误，请重新输入'); return; }
        setErr(chOldCode, chOldCodeErr, '');
        // 原手机号校验通过：旧验证码作废，进入绑定新手机号
        chOldSentCode = null;
        clearInterval(chOldTimer);
        chOldTimer = null;
        chOldCountdown = 0;
        renderChCodeBtn(chOldCodeBtn, 0, false);
        resetChangeNewStep();
        showChangeStep(2);
        toast('原手机号验证通过，请绑定新手机号');
        setTimeout(function () { chNewPhone.focus(); }, 0);
        return;
      }
      if (!validateNewPhone()) return;
      var phone = chNewPhone.value.trim();
      var code = chNewCode.value.trim();
      if (!code) { setErr(chNewCode, chNewCodeErr, '请输入短信验证码'); return; }
      if (!chNewSentCode) { setErr(chNewCode, chNewCodeErr, '请先获取验证码'); return; }
      if (phone !== chNewSentPhone) { setErr(chNewCode, chNewCodeErr, '手机号与验证码不匹配，请重新获取验证码'); return; }
      if (code !== chNewSentCode) { setErr(chNewCode, chNewCodeErr, '验证码错误，请重新输入'); return; }
      boundPhone = phone;
      phoneBinding.phone = phone; // 同步给官网第二登录
      closePhoneChangeModal();
      syncPhoneState();
      syncSecondState();
      toast('手机号修改成功');
    });

    chPrev.addEventListener('click', function () {
      // 返回第一步需重新验证原手机号
      resetChangeNewStep();
      resetChangeOldStep();
      chOldCodeHint.textContent = '验证码将发送至原手机号 ' + maskPhone(boundPhone) + '，60 秒后可重新获取。';
      showChangeStep(1);
      setTimeout(function () { chOldCode.focus(); }, 0);
    });

    $('phone-change-close').addEventListener('click', closePhoneChangeModal);
    $('phone-change-cancel').addEventListener('click', closePhoneChangeModal);
    chMask.addEventListener('click', function (e) { if (e.target === chMask) closePhoneChangeModal(); });
    // 「提交工单」由通用 a[href="#ticket-page"] 入口负责跳转，这里只需关闭弹窗
    $('pc-ticket-link').addEventListener('click', function () { closePhoneChangeModal(); });

    phoneEdit.addEventListener('click', function () {
      if (boundPhone) { openPhoneChangeModal(); return; }
      openPhoneModal('bind');
    });
    // 第二登录依赖已绑定手机号：未绑定时先提示，确认后直接进入绑定手机号
    secondEdit.addEventListener('click', function () {
      if (!boundPhone) {
        openConfirm('设置第二登录前需先绑定手机号，是否立即绑定？', function () {
          openPhoneModal('bind');
        }, { title: '提示', okText: '确认', danger: false });
        return;
      }
      openPhoneModal(phoneBinding.pwd ? 'reset' : 'second');
    });
    // 「提交工单」由通用 a[href="#ticket-page"] 入口负责跳转，这里只需关闭弹窗
    $('phone-ticket-link').addEventListener('click', function () { closePhoneModal(); });
    $('phone-cancel').addEventListener('click', closePhoneModal);
    $('phone-close').addEventListener('click', closePhoneModal);
    mask.addEventListener('click', function (e) { if (e.target === mask) closePhoneModal(); });

    if (remind) remind.addEventListener('click', openProfile);
    syncPhoneState();
    syncSecondState();

    // 点击顶部「工作台总览」或侧边菜单时离开账户信息页
    document.querySelectorAll('.nav-btn:not(.rg-switch-btn), .menu-link[data-page]').forEach(function (n) {
      n.addEventListener('click', function () { page.hidden = true; });
    });

    var tabs = page.querySelectorAll('.pf-menu-link');
    function switchProfileTab(key) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-profile-tab') === key;
        t.classList.toggle('active', on);
        if (on) page.querySelector('.profile-page-title').textContent = t.querySelector('span').textContent;
      });
      var acc = $('pf-account-body');
      var msg = $('pf-message-body');
      if (acc) acc.hidden = key !== 'account';
      if (msg) msg.hidden = key !== 'message';
      if (key === 'message' && typeof profileApi.onMessageOpen === 'function') profileApi.onMessageOpen();
    }
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        switchProfileTab(tab.getAttribute('data-profile-tab'));
      });
    });

    profileApi.open = openProfile;
  }

  /* ==========================================================
     组织管理页（头像下拉「组织管理」进入）
     侧边栏仅保留：企业信息 / 成员管理 / 角色管理 / 组织机构
     ========================================================== */
  // 成员数据（原型假数据）；owner: true 为当前企业拥有者（列表置顶、不可移除）
  var ORG_MEMBERS = [
    { uid: '1000001', name: '卢京宝', id: 'lujingbao', phone: '138****6621', mail: 'lujingbao@360.cn', dept: '数据平台部', role: '企业管理员', source: '360用户中心', on: true },
    { uid: '1000002', name: '张一鸣', id: 'zhangyiming', phone: '139****3308', mail: 'zhangyiming@360.cn', dept: '数据平台部', role: '部门管理员', source: '360用户中心', on: true },
    { uid: '1000003', name: '李思远', id: 'lisiyuan', phone: '137****1177', mail: 'lisiyuan@360.cn', dept: '数据平台部', role: '普通成员', source: '360用户中心', on: true },
    { uid: '1000004', name: '王可欣', id: 'wangkesin', phone: '135****2045', mail: 'wangkexin@360.cn', dept: '协管平台部', role: '普通成员', source: '360用户中心', on: true },
    { uid: '1000005', name: '陈沐白', id: 'chenmubai', phone: '186****8890', mail: 'chenmubai@360.cn', dept: '运维中心', role: '只读成员', source: '360用户中心', on: false },
    { uid: '1000006', name: '赵清悦', id: 'zhaoqingyue', phone: '188****4412', mail: 'zhaoqingyue@360.cn', dept: '运维中心', role: '普通成员', source: '360用户中心', on: true },
    { uid: '1000000', name: '周子航', id: 'zhouzihang', phone: '136****0518', mail: 'zhouzihang@360.cn', dept: '数据平台部', role: '企业管理员', source: '360用户中心', on: true, owner: true }
  ];
  var orgMemberSeq = 1000006;

  // 角色数据（原型假数据）：均为系统角色，不支持新建
  var ORG_ROLES = [
    { name: '拥有者', key: 'owner', type: '系统角色', desc: '租户的拥有者，用户创建租户时自动成为拥有者。' },
    { name: '企业管理员', key: 'tenant_admin', type: '系统角色', desc: '由租户拥有者指定的企业管理员。' },
    { name: '系统管理员', key: 'sys_admin', type: '系统角色', desc: '系统管理员，有全部部门管理权限。' },
    { name: '网络管理员', key: 'network_admin', type: '系统角色', desc: '负责网络权限管理。' },
    { name: '人事负责人', key: 'hr_leader', type: '系统角色', desc: '企业人事负责人。' },
    { name: '企业财务负责人', key: 'finance_leader', type: '系统角色', desc: '企业财务负责人。' },
    { name: '组织机构负责人', key: 'dept_leader', type: '系统角色', desc: '组织机构的负责人。' },
    { name: '结算单元管理员', key: 'unit_admin', type: '系统角色', desc: '结算单元管理员。' },
    { name: '结算单元财务负责人', key: 'unit_finance_leader', type: '系统角色', desc: '结算单元的财务负责人。' },
    { name: '资源组财务负责人', key: 'rg_finance_leader', type: '系统角色', desc: '资源组的财务负责人。' }
  ];

  // 组织架构树（原型假数据）；members 为该组织的直属成员 uid（根节点同样可直接添加成员）
  var ORG_TREE = {
    id: 'root', name: '智汇云试用账号', members: ['1000000', '1000001'], children: [
      {
        id: 'd1', name: '数据平台部', members: ['1000001', '1000002', '1000003'], children: [
          { id: 'd11', name: '数据研发组', members: ['1000003'], children: [] },
          // units：该组织关联的结算单元数量（关联后不支持删除）
          { id: 'd12', name: '数据分析组', members: [], children: [], units: 1 }
        ]
      },
      {
        id: 'd2', name: '协管平台部', members: ['1000004'], children: [
          { id: 'd21', name: '平台架构组', members: [], children: [] }
        ]
      },
      { id: 'd3', name: '运维中心', members: ['1000005', '1000006'], children: [] }
    ]
  };
  // 按组织名称将成员加入对应组织（找不到时加入根组织）
  function addMemberToOrgByName(uid, orgName) {
    var target = null;
    (function walk(n) {
      if (target) return;
      if (n.name === orgName) { target = n; return; }
      (n.children || []).forEach(walk);
    })(ORG_TREE);
    target = target || ORG_TREE;
    target.members = target.members || [];
    if (target.members.indexOf(uid) < 0) target.members.unshift(uid);
  }

  function initOrgPage() {
    var page = $('org-page');
    var entry = $('ud-org');
    var dashPage = $('dashboard-page');
    var profilePage = $('profile-page');
    if (!page || !entry) return;

    var titleMap = { enterprise: '企业信息', member: '成员管理', role: '角色管理', org: '组织机构' };

    /* ---------- Tab 切换 ---------- */
    function switchOrgTab(key) {
      if (!titleMap[key]) key = 'enterprise';
      page.querySelectorAll('[data-org-tab]').forEach(function (n) {
        n.classList.toggle('active', n.getAttribute('data-org-tab') === key);
      });
      page.querySelectorAll('[data-org-panel]').forEach(function (p) {
        p.hidden = p.getAttribute('data-org-panel') !== key;
      });
      $('org-page-title').textContent = titleMap[key];
      // 组织机构面板的右侧面包屑显示当前所选部门，由 renderDeptMembers 维护，
      // 这里不覆盖，避免切回该 Tab 时显示成菜单名
    }

    page.querySelectorAll('[data-org-tab]').forEach(function (n) {
      n.addEventListener('click', function () {
        switchOrgTab(n.getAttribute('data-org-tab'));
        // 点二级菜单时确保分组处于展开态
        if (n.classList.contains('org-submenu-item')) {
          $('org-menu-group').classList.add('is-expanded');
        }
      });
    });

    /* ---------- 组织管理分组折叠 ---------- */
    $('org-group-toggle').addEventListener('click', function () {
      $('org-menu-group').classList.toggle('is-expanded');
    });

    /* ---------- 打开页面 ---------- */
    function openOrg(tabKey) {
      hidePages('ecs-page', 'ticket-page', 'agent-wb-page');
      // 收起总览页与个人信息页，避免多层叠加
      if (dashPage && !dashPage.hidden) {
        document.querySelectorAll('.nav-btn').forEach(function (b) {
          if (b.textContent.indexOf('工作台总览') > -1) b.click();
        });
      }
      if (profilePage) profilePage.hidden = true;
      $('org-menu-group').classList.add('is-expanded');
      switchOrgTab(typeof tabKey === 'string' ? tabKey : 'enterprise');
      page.hidden = false;
      // 失焦以收起 :hover / :focus-within 触发的头像下拉
      if (document.activeElement) document.activeElement.blur();
    }

    entry.addEventListener('click', function (e) {
      e.preventDefault();
      openOrg();
    });

    // 点击顶部「工作台总览」或侧边菜单时离开组织管理页
    document.querySelectorAll('.nav-btn:not(.rg-switch-btn), .menu-link[data-page]').forEach(function (n) {
      n.addEventListener('click', function () { page.hidden = true; });
    });

    /* ---------- 企业信息：复制企业地址 ---------- */
    $('org-copy-btn').addEventListener('click', function () {
      var txt = $('org-addr').textContent.trim();
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = txt;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (err) { /* 忽略，仅提示 */ }
        document.body.removeChild(ta);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).catch(fallback);
      } else {
        fallback();
      }
      toast('企业地址已复制');
    });

    /* ---------- 企业信息：编辑 / 保存 / 取消 ---------- */
    var entCard = $('org-ent-card');
    var entName = $('org-ent-name');
    var entDesc = $('org-ent-desc');
    var logoImg = $('org-logo-img');
    var entSaved = { name: entName.value, desc: entDesc.value, logo: '' };
    var entDraftLogo = '';

    function renderLogo(src) {
      logoImg.hidden = !src;
      if (src) logoImg.src = src; else logoImg.removeAttribute('src');
      $('org-logo-placeholder').hidden = !!src;
      $('org-logo-remove').hidden = !src;
    }
    function syncDescCount() { $('org-ent-desc-count').textContent = entDesc.value.length; }
    function setEntEditing(on) {
      entCard.classList.toggle('is-editing', on);
      entName.disabled = !on;
      entDesc.disabled = !on;
      $('org-ent-edit').hidden = on;
      $('org-ent-name-error').hidden = true;
      entName.classList.remove('is-error');
    }
    function enterEntEdit() {
      entDraftLogo = entSaved.logo;
      setEntEditing(true);
      syncDescCount();
      entName.focus();
    }
    function cancelEntEdit() {
      entName.value = entSaved.name;
      entDesc.value = entSaved.desc;
      entDraftLogo = entSaved.logo;
      renderLogo(entSaved.logo);
      setEntEditing(false);
    }
    function saveEnt() {
      var name = entName.value.trim();
      var err = $('org-ent-name-error');
      if (!name) {
        err.textContent = '请输入企业名称';
        err.hidden = false;
        entName.classList.add('is-error');
        entName.focus();
        return;
      }
      entName.value = name;
      entSaved = { name: name, desc: entDesc.value.trim(), logo: entDraftLogo };
      entDesc.value = entSaved.desc;
      setEntEditing(false);
      // 同步顶部企业切换按钮/组织树根节点名称
      ORG_TREE.name = name;
      toast('企业信息已保存');
    }

    $('org-ent-edit').addEventListener('click', enterEntEdit);
    $('org-ent-cancel').addEventListener('click', cancelEntEdit);
    $('org-ent-save').addEventListener('click', saveEnt);
    entDesc.addEventListener('input', syncDescCount);
    entName.addEventListener('input', function () {
      if (entName.value.trim()) {
        $('org-ent-name-error').hidden = true;
        entName.classList.remove('is-error');
      }
    });

    // Logo：仅编辑态可上传
    $('org-logo-box').addEventListener('click', function () {
      if (!entCard.classList.contains('is-editing')) return;
      $('org-logo-file').click();
    });
    $('org-logo-file').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      if (!f) return;
      if (!/^image\/(png|jpeg|svg\+xml)$/.test(f.type)) { toast('仅支持 PNG、JPG、SVG 格式'); return; }
      if (f.size > 2 * 1024 * 1024) { toast('图片大小不能超过 2MB'); return; }
      var reader = new FileReader();
      reader.onload = function (ev) {
        entDraftLogo = ev.target.result;
        renderLogo(entDraftLogo);
      };
      reader.readAsDataURL(f);
    });
    $('org-logo-remove').addEventListener('click', function () {
      entDraftLogo = '';
      renderLogo('');
    });
    renderLogo('');
    setEntEditing(false);

    /* ---------- 成员管理 ---------- */
    function renderMembers(kw) {
      var q = String(kw || '').trim().toLowerCase();
      var list = ORG_MEMBERS.filter(function (m) {
        if (!q) return true;
        return [m.uid, m.name, m.id, m.phone, m.mail].some(function (v) {
          return String(v || '').toLowerCase().indexOf(q) > -1;
        });
      });
      // 企业拥有者始终排在列表第一位
      list = list.filter(function (m) { return m.owner; })
        .concat(list.filter(function (m) { return !m.owner; }));
      $('org-member-tbody').innerHTML = list.map(function (m) {
        var removeBtn = m.owner
          ? '<a class="org-row-action is-disabled" href="#" data-owner="1" title="企业拥有者不可移除">移除</a>'
          : '<a class="org-row-action" href="#" data-act="remove" data-uid="' + escapeHtml(m.uid) + '">移除</a>';
        return '<tr>' +
          '<td>' + escapeHtml(m.uid) + '</td>' +
          '<td>' + escapeHtml(m.name) + (m.owner ? '<span class="org-owner-tag">拥有者</span>' : '') + '</td>' +
          '<td>' + escapeHtml(m.id) + '</td>' +
          '<td>' + escapeHtml(m.mail || '-') + '</td>' +
          '<td>' + escapeHtml(m.phone || '-') + '</td>' +
          '<td>' + escapeHtml(m.source || '-') + '</td>' +
          '<td class="col-num"><span class="org-row-actions">' +
          '<a class="org-row-action" href="#" data-act="edit" data-uid="' + escapeHtml(m.uid) + '">编辑</a>' +
          removeBtn +
          '</span></td>' +
          '</tr>';
      }).join('');
      $('org-member-empty').hidden = list.length !== 0;
      $('org-member-total').textContent = list.length;
    }
    renderMembers('');
    $('org-member-search-btn').addEventListener('click', function () {
      renderMembers($('org-member-search').value);
    });
    $('org-member-search').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') renderMembers($('org-member-search').value);
    });
    /* ---------- 成员管理：添加成员按钮 ---------- */
    $('org-member-add').addEventListener('click', function () { openCreateMember(); });

    function openOm(id) { $(id).hidden = false; }
    function closeOm(id) { $(id).hidden = true; }
    document.querySelectorAll('[data-om-close]').forEach(function (b) {
      b.addEventListener('click', function () { closeOm(b.getAttribute('data-om-close')); });
    });
    ['om-create-mask', 'om-invite-mask', 'om-import-mask', 'od-form-mask', 'od-leader-mask'].forEach(function (id) {
      $(id).addEventListener('click', function (e) { if (e.target === $(id)) closeOm(id); });
    });

    // 部门 / 角色下拉选项
    function deptOptions() {
      var html = '';
      (function walk(n, depth) {
        html += '<option value="' + escapeHtml(n.name) + '">' + new Array(depth + 1).join('　') + escapeHtml(n.name) + '</option>';
        (n.children || []).forEach(function (c) { walk(c, depth + 1); });
      })(ORG_TREE, 0);
      return html;
    }
    /* 添加成员 / 编辑成员（复用同一弹框；编辑时仅姓名可修改） */
    var omFields = ['phone', 'name'];
    var omEditing = null; // 当前编辑的成员对象；null 表示添加模式
    var omTitle = document.querySelector('#om-create-mask .modal-title');
    function setOmMode(member) {
      omEditing = member || null;
      var editing = !!omEditing;
      omTitle.textContent = editing ? '编辑成员' : '添加成员';
      $('om-create-mask').querySelector('.modal').setAttribute('aria-label', editing ? '编辑成员' : '添加成员');
      var src = editing ? (omEditing.source || '360用户中心') : '360用户中心';
      $('om-source').innerHTML = '<option value="' + escapeHtml(src) + '" selected>' + escapeHtml(src) + '</option>';
      $('om-source').disabled = editing;
      $('om-phone').disabled = editing;
      $('om-phone').closest('.form-row').querySelector('.form-label').classList.toggle('required', !editing);
      $('om-name').closest('.form-row').querySelector('.form-label').classList.toggle('required', editing);
    }
    function omErr(key, msg) {
      var el = $('om-' + key + '-error');
      el.textContent = msg || '';
      el.hidden = !msg;
      $('om-' + key).classList.toggle('is-error', !!msg);
    }
    omFields.forEach(function (k) {
      $('om-' + k).addEventListener('input', function () { omErr(k, ''); });
    });
    function openCreateMember() {
      setOmMode(null);
      omFields.forEach(function (k) { $('om-' + k).value = ''; omErr(k, ''); });
      openOm('om-create-mask');
      $('om-phone').focus();
    }
    function openEditMember(m) {
      setOmMode(m);
      omFields.forEach(function (k) { omErr(k, ''); });
      $('om-phone').value = m.phone || '';
      $('om-name').value = m.name || '';
      openOm('om-create-mask');
      $('om-name').focus();
      $('om-name').select();
    }
    $('om-create-ok').addEventListener('click', function () {
      var v = {};
      omFields.forEach(function (k) { v[k] = $('om-' + k).value.trim(); omErr(k, ''); });
      if (omEditing) {
        if (!v.name) { omErr('name', '请输入姓名'); return; }
        omEditing.name = v.name;
        closeOm('om-create-mask');
        renderMembers($('org-member-search').value);
        toast('成员「' + v.name + '」已更新');
        omEditing = null;
        return;
      }
      if (!v.phone) { omErr('phone', '请输入注册手机号'); return; }
      if (!/^1\d{10}$/.test(v.phone)) { omErr('phone', '请输入正确的11位手机号'); return; }
      var masked = v.phone.slice(0, 3) + '****' + v.phone.slice(7);
      if (ORG_MEMBERS.some(function (m) { return m.phone === masked; })) { omErr('phone', '该手机号已是企业成员'); return; }
      var name = v.name || ('用户' + v.phone.slice(7));
      ORG_MEMBERS.unshift({
        uid: String(++orgMemberSeq), name: name, id: 'u' + v.phone,
        phone: masked, mail: '',
        dept: ORG_TREE.name, role: '普通成员',
        source: $('om-source').value || '360用户中心', on: true
      });
      addMemberToOrgByName(String(orgMemberSeq), ORG_TREE.name);
      closeOm('om-create-mask');
      $('org-member-search').value = '';
      renderMembers('');
      toast('成员「' + name + '」已添加');
    });

    /* 邀请成员 */
    function genInviteLink() {
      var code = Math.random().toString(36).slice(2, 10).toUpperCase();
      $('om-invite-link').value = 'https://id.idaas.360.cn/invite/726165236704346112?code=' + code +
        '&expire=' + $('om-invite-expire').value + 'd';
    }
    function openInvite() {
      $('om-invite-dept').innerHTML = deptOptions();
      $('om-invite-expire').value = '7';
      genInviteLink();
      openOm('om-invite-mask');
    }
    $('om-invite-dept').addEventListener('change', genInviteLink);
    $('om-invite-expire').addEventListener('change', genInviteLink);
    $('om-invite-copy').addEventListener('click', function () {
      var inp = $('om-invite-link');
      inp.select();
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(inp.value).catch(function () { document.execCommand('copy'); });
        else document.execCommand('copy');
      } catch (err) { /* 忽略 */ }
      toast('邀请链接已复制');
    });

    /* 批量导入 */
    var importFile = null;
    function setImportFile(f) {
      importFile = f || null;
      $('om-file').hidden = !importFile;
      $('om-drop').hidden = !!importFile;
      $('om-file-name').textContent = importFile ? importFile.name : '';
      $('om-import-error').hidden = true;
    }
    function acceptImportFile(f) {
      if (!f) return;
      if (!/\.xls$/i.test(f.name)) {
        $('om-import-error').textContent = '仅支持扩展名为 .xls 的文件';
        $('om-import-error').hidden = false;
        return;
      }
      if (f.size > 5 * 1024 * 1024) {
        $('om-import-error').textContent = '文件大小不能超过 5MB';
        $('om-import-error').hidden = false;
        return;
      }
      setImportFile(f);
    }
    function openImport() {
      setImportFile(null);
      openOm('om-import-mask');
    }
    var drop = $('om-drop');
    drop.addEventListener('click', function () { $('om-import-file').click(); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('om-import-file').click(); } });
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('is-over'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('is-over'); });
    drop.addEventListener('drop', function (e) {
      e.preventDefault();
      drop.classList.remove('is-over');
      acceptImportFile(e.dataTransfer.files && e.dataTransfer.files[0]);
    });
    $('om-import-file').addEventListener('change', function () {
      acceptImportFile(this.files && this.files[0]);
      this.value = '';
    });
    $('om-file-remove').addEventListener('click', function () { setImportFile(null); });
    $('om-tpl-download').addEventListener('click', function () { toast('已开始下载：成员导入模板.xls'); });
    $('om-import-ok').addEventListener('click', function () {
      if (!importFile) {
        $('om-import-error').textContent = '请先上传要导入的文件';
        $('om-import-error').hidden = false;
        return;
      }
      // 原型演示：模拟解析出 3 条成员
      var depts = ['数据研发组', '平台架构组', '运维中心'];
      var names = ['周亦然', '孙若溪', '吴承泽'];
      var added = 0;
      names.forEach(function (n, i) {
        var id = 'import_' + Date.now().toString(36).slice(-4) + i;
        ORG_MEMBERS.unshift({
          uid: String(++orgMemberSeq), name: n, id: id, phone: '13' + (i + 5) + '****' + (1000 + Math.floor(Math.random() * 8999)),
          mail: id + '@360.cn', dept: depts[i], role: '普通成员', source: '360用户中心', on: true
        });
        addMemberToOrgByName(String(orgMemberSeq), depts[i]);
        added++;
      });
      closeOm('om-import-mask');
      $('org-member-search').value = '';
      renderMembers('');
      toast('导入完成：成功 ' + added + ' 条，失败 0 条');
    });
    $('org-member-tbody').addEventListener('click', function (e) {
      var a = e.target.closest('.org-row-action');
      if (!a) return;
      e.preventDefault();
      if (a.classList.contains('is-disabled')) return;
      var uid = a.getAttribute('data-uid');
      var m = ORG_MEMBERS.filter(function (x) { return x.uid === uid; })[0];
      if (!m) return;
      var act = a.getAttribute('data-act');
      if (act === 'edit') {
        openEditMember(m);
      } else if (act === 'remove') {
        if (m.owner) return;
        openConfirm('确认将成员「' + escapeHtml(m.name) + '」移出企业？移除后该成员将无法访问企业内资源。', function () {
          var idx = ORG_MEMBERS.indexOf(m);
          if (idx > -1) ORG_MEMBERS.splice(idx, 1);
          // 同步从所有组织中移除
          (function walk(n) {
            n.members = (n.members || []).filter(function (u) { return u !== m.uid; });
            (n.children || []).forEach(walk);
          })(ORG_TREE);
          renderMembers($('org-member-search').value);
          toast('成员「' + m.name + '」已移除');
        }, { title: '移除成员', okText: '确定移除' });
      }
    });

    /* ---------- 角色管理 ---------- */
    function renderRoles(kw) {
      var q = String(kw || '').trim().toLowerCase();
      var list = ORG_ROLES.filter(function (r) {
        if (!q) return true;
        return r.name.toLowerCase().indexOf(q) > -1;
      });
      $('org-role-tbody').innerHTML = list.map(function (r) {
        return '<tr>' +
          '<td>' + escapeHtml(r.name) + '</td>' +
          '<td class="org-role-desc" title="' + escapeHtml(r.desc) + '">' + escapeHtml(r.desc) + '</td>' +
          '<td>' + escapeHtml(r.type) + '</td>' +
          '</tr>';
      }).join('');
      $('org-role-empty').hidden = list.length !== 0;
      $('org-role-total').textContent = list.length;
    }
    renderRoles('');
    $('org-role-search-btn').addEventListener('click', function () {
      renderRoles($('org-role-search').value);
    });
    $('org-role-search').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') renderRoles($('org-role-search').value);
    });
    /* ---------- 组织机构：左树右表 ---------- */
    var openNodes = Object.create(null);
    openNodes.root = true;
    var activeDept = 'root';
    var treeKeyword = '';
    var checkedUids = Object.create(null);

    // 节点自身或子孙是否命中关键字（搜索时保留祖先链路）
    function nodeMatches(node, kw) {
      if (!kw) return true;
      if (node.name.toLowerCase().indexOf(kw) > -1) return true;
      return (node.children || []).some(function (c) { return nodeMatches(c, kw); });
    }

    // 扁平化树，按展开状态输出；搜索时自动展开命中链路
    function renderTree() {
      var html = '';
      var kw = treeKeyword;
      (function walk(node, depth) {
        if (!nodeMatches(node, kw)) return;
        var hasChild = node.children && node.children.length > 0;
        var isOpen = kw ? true : !!openNodes[node.id];
        html += '<div class="org-tree-node' + (node.id === activeDept ? ' active' : '') +
          (isOpen ? ' is-open' : '') + (depth === 0 ? ' is-root' : '') + '" data-dept="' + node.id +
          '" style="padding-left:' + (8 + depth * 28) + 'px" title="' + escapeHtml(node.name) + '">' +
          '<span class="org-tree-toggler' + (hasChild ? '' : ' is-leaf') + '" data-toggle="' + node.id + '">' +
          '<svg viewBox="0 0 10 10"><path d="M3 1.5L7.5 5 3 8.5z" fill="currentColor"/></svg>' +
          '</span>' +
          '<span class="org-tree-name">' + escapeHtml(node.name) + '</span>' +
          '<span class="org-tree-more" data-more="' + node.id + '" title="更多操作">' +
          '<svg viewBox="0 0 16 16"><circle cx="8" cy="3.5" r="1.1" fill="currentColor"/><circle cx="8" cy="8" r="1.1" fill="currentColor"/><circle cx="8" cy="12.5" r="1.1" fill="currentColor"/></svg>' +
          '</span>' +
          '</div>';
        if (hasChild && isOpen) {
          node.children.forEach(function (c) { walk(c, depth + 1); });
        }
      })(ORG_TREE, 0);
      $('org-tree').innerHTML = html || '<div class="org-tree-empty">未找到匹配的组织</div>';
    }

    function findNode(node, id) {
      if (node.id === id) return node;
      for (var i = 0; i < (node.children || []).length; i++) {
        var hit = findNode(node.children[i], id);
        if (hit) return hit;
      }
      return null;
    }

    var currentList = [];

    function memberByUid(uid) {
      return ORG_MEMBERS.filter(function (m) { return m.uid === uid; })[0];
    }

    function renderDeptMembers() {
      var node = findNode(ORG_TREE, activeDept) || ORG_TREE;
      // 当前组织的直属成员（根组织同样按直属成员展示）
      var list = (node.members || []).map(memberByUid).filter(Boolean);
      // 搜索框同时支持姓名/用户名过滤成员
      if (treeKeyword) {
        var memberHit = list.filter(function (m) {
          return (m.name + '|' + m.id + '|' + m.uid).toLowerCase().indexOf(treeKeyword) > -1;
        });
        if (memberHit.length) list = memberHit;
      }
      currentList = list;
      $('org-tree-tbody').innerHTML = list.map(function (m) {
        var ck = checkedUids[m.uid] ? ' checked' : '';
        return '<tr>' +
          '<td class="col-check"><label class="chk"><input type="checkbox" data-uid="' + m.uid + '"' + ck +
          ' aria-label="选择成员"><span class="chk-box"></span></label></td>' +
          '<td>' + escapeHtml(m.uid) + '</td>' +
          '<td>' + escapeHtml(m.name) + '</td>' +
          '<td title="' + escapeHtml(m.id) + '">' + escapeHtml(m.id) + '</td>' +
          '<td title="' + escapeHtml(m.mail) + '">' + escapeHtml(m.mail || '') + '</td>' +
          '<td>+86 ' + escapeHtml(m.phone) + '</td>' +
          '<td class="col-num"><a class="org-row-op" href="#" data-row-uid="' + m.uid + '">操作' +
          '<svg viewBox="0 0 12 12" fill="none"><path d="M3 4.5L6 7.5l3-3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '</a></td>' +
          '</tr>';
      }).join('');
      $('org-tree-empty').hidden = list.length !== 0;
      $('org-tree-total').textContent = list.length;
      $('org-tree-crumb').textContent = node.name;
      syncCheckState();
    }

    // 同步全选框与批量按钮状态
    function syncCheckState() {
      var n = currentList.filter(function (m) { return checkedUids[m.uid]; }).length;
      var all = $('org-tree-check-all');
      all.checked = currentList.length > 0 && n === currentList.length;
      all.indeterminate = n > 0 && n < currentList.length;
      $('org-dept-remove').disabled = n === 0;
    }

    function hideMenus() {
      $('org-tree-menu').hidden = true;
      $('org-row-menu').hidden = true;
      document.querySelectorAll('.org-tree-node.menu-open').forEach(function (n) { n.classList.remove('menu-open'); });
    }

    // 将浮层定位到触发元素下方（相对于定位容器）
    function placeMenu(menu, trigger, alignRight) {
      var box = menu.offsetParent || menu.parentNode;
      var br = box.getBoundingClientRect();
      var tr = trigger.getBoundingClientRect();
      menu.hidden = false;
      menu.style.top = (tr.bottom - br.top + 4) + 'px';
      menu.style.left = (alignRight ? tr.right - br.left - menu.offsetWidth : tr.left - br.left - 8) + 'px';
    }

    renderTree();
    renderDeptMembers();

    var deptMenuTarget = null;
    $('org-tree').addEventListener('click', function (e) {
      var more = e.target.closest('[data-more]');
      if (more) {
        e.stopPropagation();
        var wasOpen = !$('org-tree-menu').hidden && deptMenuTarget === more.getAttribute('data-more');
        hideMenus();
        if (wasOpen) return;
        deptMenuTarget = more.getAttribute('data-more');
        // 根节点：仅可添加成员 / 添加子组织，不可编辑 / 删除
        var isRoot = deptMenuTarget === 'root';
        $('org-tree-menu').querySelectorAll('[data-dept-act]').forEach(function (it) {
          var act = it.getAttribute('data-dept-act');
          it.hidden = isRoot && act !== 'add' && act !== 'member';
        });
        more.closest('.org-tree-node').classList.add('menu-open');
        $('org-tree-menu').hidden = false;
        var box = $('org-tree-menu').parentNode.getBoundingClientRect();
        var r = more.getBoundingClientRect();
        $('org-tree-menu').style.top = (r.bottom - box.top + 4) + 'px';
        $('org-tree-menu').style.left = (r.left - box.left - 8) + 'px';
        return;
      }
      var toggler = e.target.closest('[data-toggle]');
      if (toggler && !treeKeyword) {
        var tid = toggler.getAttribute('data-toggle');
        openNodes[tid] = !openNodes[tid];
        renderTree();
        return;
      }
      var node = e.target.closest('[data-dept]');
      if (!node) return;
      activeDept = node.getAttribute('data-dept');
      checkedUids = Object.create(null);
      renderTree();
      renderDeptMembers();
    });

    $('org-tree-menu').addEventListener('click', function (e) {
      var item = e.target.closest('[data-dept-act]');
      if (!item || item.classList.contains('is-disabled')) return;
      var node = findNode(ORG_TREE, deptMenuTarget);
      hideMenus();
      if (!node) return;
      var act = item.getAttribute('data-dept-act');
      if (act === 'add') openDeptForm(node, null);
      else if (act === 'edit') openDeptForm(findParent(ORG_TREE, node.id), node);
      else if (act === 'del') confirmDeleteDept(node);
      else if (act === 'member') openMemberPicker(node);
    });

    function findParent(node, id) {
      var kids = node.children || [];
      for (var i = 0; i < kids.length; i++) {
        if (kids[i].id === id) return node;
        var hit = findParent(kids[i], id);
        if (hit) return hit;
      }
      return null;
    }

    /* ---------- 新建 / 编辑组织（上级组织只读） ---------- */
    var deptSeq = 100;
    var deptFormParent = null;
    var deptFormEditing = null;
    function deptErr(msg) {
      $('od-name-error').textContent = msg || '';
      $('od-name-error').hidden = !msg;
      $('od-name').classList.toggle('is-error', !!msg);
    }
    function openDeptForm(parent, editing) {
      if (!parent) return;
      deptFormParent = parent;
      deptFormEditing = editing || null;
      var title = editing ? '编辑组织' : '新建组织';
      $('od-form-title').textContent = title;
      $('od-form-mask').querySelector('.modal').setAttribute('aria-label', title);
      $('od-name-label').textContent = editing ? '组织名称' : '新组织名';
      $('od-parent').innerHTML = '<option selected>' + escapeHtml(parent.name) + '</option>';
      $('od-name').value = editing ? editing.name : '';
      deptErr('');
      openOm('od-form-mask');
      $('od-name').focus();
    }
    $('od-name').addEventListener('input', function () { deptErr(''); });
    $('od-name').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') $('od-form-ok').click();
    });
    $('od-form-ok').addEventListener('click', function () {
      var name = $('od-name').value.trim();
      if (!name) { deptErr('请输入组织名称'); return; }
      var dup = (deptFormParent.children || []).some(function (c) {
        return c.name === name && c !== deptFormEditing;
      });
      if (dup) { deptErr('同级组织下已存在该名称'); return; }
      if (deptFormEditing) {
        var old = deptFormEditing.name;
        deptFormEditing.name = name;
        ORG_MEMBERS.forEach(function (m) { if (m.dept === old) m.dept = name; });
        toast('组织「' + name + '」已更新');
      } else {
        deptFormParent.children = deptFormParent.children || [];
        deptFormParent.children.push({ id: 'n' + (++deptSeq), name: name, members: [], children: [] });
        openNodes[deptFormParent.id] = true;
        toast('组织「' + name + '」已创建');
      }
      closeOm('od-form-mask');
      renderTree();
      renderDeptMembers();
    });

    /* ---------- 删除组织：有成员 / 子组织 / 关联结算单元时不支持删除，否则二次确认 ---------- */
    function confirmDeleteDept(node) {
      var parent = findParent(ORG_TREE, node.id);
      if (!parent) return;
      var block = '';
      if ((node.members || []).length) block = '当前组织下有成员，不支持删除';
      else if ((node.children || []).length) block = '当前组织下有子组织，不支持删除';
      else if (node.units > 0) block = '当前组织关联了结算单元，不支持删除';
      if (block) {
        openConfirm(block, null, { title: '删除组织', okText: '知道了', danger: false, hideCancel: true });
        return;
      }
      openConfirm('确定删除组织「' + escapeHtml(node.name) + '」吗？', function () {
        parent.children = parent.children.filter(function (c) { return c !== node; });
        if (activeDept === node.id) activeDept = parent.id;
        checkedUids = Object.create(null);
        renderTree();
        renderDeptMembers();
        toast('组织「' + node.name + '」已删除');
      }, { title: '删除组织', okText: '确定删除' });
    }

    /* ---------- 组织下添加成员（已在该组织内的成员不可选） ---------- */
    var pickNode = null;
    var picked = Object.create(null);
    function renderPickList() {
      var kw = $('od-leader-search').value.trim().toLowerCase();
      var exist = pickNode ? (pickNode.members || []) : [];
      var list = ORG_MEMBERS.filter(function (m) {
        return !kw || (m.name + '|' + m.id + '|' + m.uid).toLowerCase().indexOf(kw) > -1;
      });
      $('od-leader-list').innerHTML = list.length ? list.map(function (m) {
        var added = exist.indexOf(m.uid) > -1;
        var dis = added ? ' disabled' : '';
        var ck = added || picked[m.uid] ? ' checked' : '';
        return '<label class="od-leader-item' + (added ? ' is-disabled' : '') + '"' +
          (added ? ' title="该成员已在当前组织中"' : '') + '>' +
          '<span class="chk"><input type="checkbox" data-leader-uid="' + m.uid + '"' + ck + dis + '><span class="chk-box"></span></span>' +
          '<span class="od-leader-name">' + escapeHtml(m.name) + '</span>' +
          '<span class="od-leader-meta">' + escapeHtml(m.id) + ' · ' + escapeHtml(m.uid) + '</span>' +
          (added ? '<span class="od-leader-tag">已添加</span>' : '') +
          '</label>';
      }).join('') : '<div class="org-tree-empty">未找到匹配的成员</div>';
      $('od-leader-count').textContent = Object.keys(picked).length;
    }
    function openMemberPicker(node) {
      if (!node) return;
      pickNode = node;
      pickNode.members = pickNode.members || [];
      picked = Object.create(null);
      $('od-leader-dept').textContent = node.name;
      $('od-leader-search').value = '';
      renderPickList();
      openOm('od-leader-mask');
    }
    $('od-leader-search').addEventListener('input', renderPickList);
    $('od-leader-list').addEventListener('change', function (e) {
      var cb = e.target.closest('input[data-leader-uid]');
      if (!cb || cb.disabled) return;
      var uid = cb.getAttribute('data-leader-uid');
      if (cb.checked) picked[uid] = true; else delete picked[uid];
      $('od-leader-count').textContent = Object.keys(picked).length;
    });
    $('od-leader-ok').addEventListener('click', function () {
      if (!pickNode) return;
      // 保持成员列表顺序，追加到当前组织
      var adds = ORG_MEMBERS.filter(function (m) {
        return picked[m.uid] && pickNode.members.indexOf(m.uid) < 0;
      }).map(function (m) { return m.uid; });
      if (!adds.length) { toast('请选择要添加的成员'); return; }
      pickNode.members = pickNode.members.concat(adds);
      closeOm('od-leader-mask');
      if (activeDept !== pickNode.id) {
        activeDept = pickNode.id;
        checkedUids = Object.create(null);
        renderTree();
      }
      renderDeptMembers();
      toast('已向组织「' + pickNode.name + '」添加 ' + adds.length + ' 名成员');
    });

    // 从当前组织移除成员（不影响企业成员身份）
    function removeFromOrg(uids) {
      var node = findNode(ORG_TREE, activeDept) || ORG_TREE;
      var names = uids.map(memberByUid).filter(Boolean).map(function (m) { return m.name; });
      var tip = uids.length === 1 ?
        '确认将成员「' + escapeHtml(names[0] || '') + '」从组织「' + escapeHtml(node.name) + '」中移除？' :
        '确认将所选 ' + uids.length + ' 名成员从组织「' + escapeHtml(node.name) + '」中移除？';
      openConfirm(tip, function () {
        node.members = (node.members || []).filter(function (u) { return uids.indexOf(u) < 0; });
        uids.forEach(function (u) { delete checkedUids[u]; });
        renderDeptMembers();
        toast('已移除 ' + uids.length + ' 名成员');
      }, { title: '移除成员', okText: '确定移除' });
    }

    function doSearch() {
      treeKeyword = $('org-tree-search').value.trim().toLowerCase();
      renderTree();
      renderDeptMembers();
    }
    $('org-tree-search-btn').addEventListener('click', doSearch);
    $('org-tree-search').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') doSearch();
    });
    $('org-tree-search').addEventListener('input', function () {
      if (!this.value) doSearch();
    });

    $('org-tree-check-all').addEventListener('change', function () {
      var on = this.checked;
      currentList.forEach(function (m) {
        if (on) checkedUids[m.uid] = true; else delete checkedUids[m.uid];
      });
      renderDeptMembers();
    });

    var rowMenuUid = null;
    $('org-tree-tbody').addEventListener('change', function (e) {
      var cb = e.target.closest('input[data-uid]');
      if (!cb) return;
      var uid = cb.getAttribute('data-uid');
      if (cb.checked) checkedUids[uid] = true; else delete checkedUids[uid];
      syncCheckState();
    });
    $('org-tree-tbody').addEventListener('click', function (e) {
      var a = e.target.closest('.org-row-op');
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      var uid = a.getAttribute('data-row-uid');
      var wasOpen = !$('org-row-menu').hidden && rowMenuUid === uid;
      hideMenus();
      if (wasOpen) return;
      rowMenuUid = uid;
      placeMenu($('org-row-menu'), a, true);
    });

    $('org-row-menu').addEventListener('click', function (e) {
      var item = e.target.closest('[data-row-act]');
      if (!item) return;
      hideMenus();
      if (item.getAttribute('data-row-act') === 'remove' && rowMenuUid) removeFromOrg([rowMenuUid]);
    });

    document.addEventListener('click', function (e) {
      if (e.target.closest('#org-tree-menu, #org-row-menu')) return;
      hideMenus();
    });

    $('org-dept-add').addEventListener('click', function () {
      openDeptForm(findNode(ORG_TREE, activeDept) || ORG_TREE, null);
    });
    $('org-dept-add-member').addEventListener('click', function () {
      openMemberPicker(findNode(ORG_TREE, activeDept) || ORG_TREE);
    });
    $('org-dept-remove').addEventListener('click', function () {
      var uids = currentList.filter(function (m) { return checkedUids[m.uid]; }).map(function (m) { return m.uid; });
      if (uids.length) removeFromOrg(uids);
    });
  }

  // 供其它模块（如消息下拉「查看更多」）打开个人信息页
  var profileApi = { open: null, onMessageOpen: null };

  // 在所有初始化完成后执行
  initDashboard();
  initResourceOverview();
  initMoreProducts();
  initPaneTabs();
  initSchemeSwitch();
  initProfilePage();
  initSitePage();
  initOrgPage();

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ==========================================================
     数据：结算单元
     ========================================================== */
  // 标签库：个数少（≤10）且可持续管理（新增/编辑/移除）；
  // 一个结算单元只挂 1 个标签，一个标签可关联多个结算单元。
  // 结算单元标签库（构造数据保留这几个标签值）
  var UNIT_TAGS = [
    '集团外', '集团内非中台', '中台内', '中台内非智汇云', '智汇云'
  ];
  var unitTagSeq = UNIT_TAGS.length + 1;
  var unitTags = UNIT_TAGS.map(function (name, i) { return { id: i + 1, name: name }; });

  function findUnitTag(tagId) {
    for (var i = 0; i < unitTags.length; i++) {
      if (unitTags[i].id === tagId) return unitTags[i];
    }
    return null;
  }
  function unitTagName(tagId) {
    var t = findUnitTag(tagId);
    return t ? t.name : null;
  }
  // 标签名 → 标签 id；不存在则自动创建（用于初始推断）
  function unitTagIdOf(name) {
    for (var i = 0; i < unitTags.length; i++) {
      if (unitTags[i].name === name) return unitTags[i].id;
    }
    var id = unitTagSeq++;
    unitTags.push({ id: id, name: name });
    return id;
  }
  // 统计某个标签关联的结算单元数
  function unitTagCount(tagId) {
    var n = 0;
    UNITS.forEach(function (u) { if (u.tagId === tagId) n++; });
    return n;
  }

  // 依据结算单元名称/组织架构推断归属标签，取不到再按序轮转兜底
  function unitTagOf(name, org, i) {
    if (name.indexOf('智汇云') > -1 || org.indexOf('智汇云') > -1) return '智汇云';
    if (org.indexOf('技术中台') > -1) return '中台内非智汇云';
    if (org.indexOf('互联网') > -1 || org.indexOf('数字安全') > -1 || org.indexOf('职能平台') > -1) {
      return '集团内非中台';
    }
    return UNIT_TAGS[i % UNIT_TAGS.length];
  }

  var SEED = [
    ['互联网-商业化中心-商业产品事业部-拓展', '互联网/商业化中心/商业产品事业部', '于成龙(yuchenglong-sal)、李冬(lidong-sal)', 0],
    ['智汇云-基础架构部-中间件', '技术中台/智汇云产品部/基础架构部', '文启源(wenqiyuan)、王颖异(wangyingyi)', 20],
    ['智汇云-系统部-大数据', '技术中台/智汇云产品部/系统部', '王锋(wangfeng3)、孙伟(sunwei6)', 6],
    ['智汇云-云平台部-裸金属', '技术中台/智汇云产品部/云平台部', '魏冬(weidong)、刘捷(liujie3)', 2],
    ['数字安全-赋能支持中心', '数字安全/赋能支持中心/业务赋能与解决方案部', '周猛(zhoumeng1)、赵宇(zhaoyu6)', 1],
    ['数字安全-城市三部-华东金融部', '数字安全/城市三部/城市三部-华东金融部', '陈明(chenming3)、刘凤瑞(liufengrui)', 1],
    ['数字安全-AI咨询与战略落地中心-AI-FDE组', '数字安全/AI咨询与战略落地中心/AI咨询与战略落地中心-AI-FDE组', '李博(libo9)、杨波(yangbo7)', 1],
    ['职能平台-战略和投资中心-投资管理部', '职能平台/战略和投资中心/战略和投资中心', '洪兆(hongzhao)、向其奇(xiangqiqi1)', 1],
    ['智汇云-云服务运维部', '技术中台/智汇云产品部/云服务运维部', '魏冬(weidong)、刘捷(liujie3)', 1],
    ['职能平台-运营管理中心-集中采购部', '职能平台/运营管理中心/集中采购部', '张雪(zhangxue5)、管智鹏(guanzhipeng)', 1]
  ];

  var BU = [
    { name: '互联网', root: '互联网', mid: ['商业化中心', '搜索事业部', '浏览器事业部', '智能硬件事业部'] },
    { name: '数字安全', root: '数字安全', mid: ['城市一部', '城市二部', '城市三部', '赋能支持中心', 'AI咨询与战略落地中心'] },
    { name: '技术中台', root: '技术中台', mid: ['智汇云产品部', '基础研发部', '数据平台部'] },
    { name: '职能平台', root: '职能平台', mid: ['运营管理中心', '战略和投资中心', '人力资源中心', '财务中心'] }
  ];
  var TEAM = ['中间件', '大数据', '裸金属', '存储', '网络', '安全合规', '交付支持', '解决方案', '客户成功', '平台研发', '算法组', '运维组'];
  var USERS = [
    '张伟(zhangwei1)', '李娜(lina2)', '王强(wangqiang3)', '刘洋(liuyang4)', '陈静(chenjing5)',
    '杨帆(yangfan6)', '赵磊(zhaolei7)', '黄敏(huangmin8)', '周涛(zhoutao9)', '吴迪(wudi10)',
    '徐亮(xuliang11)', '孙杰(sunjie12)', '马超(machao13)', '朱琳(zhulin14)', '胡兵(hubing15)'
  ];

  function buildUnits() {
    var rows = SEED.map(function (r, i) {
      return {
        id: i + 1, name: r[0], org: r[1], admins: r[2], groups: r[3],
        tagId: unitTagIdOf(unitTagOf(r[0], r[1], i))
      };
    });

    // 枚举 (事业群 → 二级部门 → 小组) 的全部组合，保证结算单元名称唯一；
    // 组合用尽后追加轮次后缀继续补足到 262 条。
    var combos = [];
    BU.forEach(function (bu) {
      bu.mid.forEach(function (mid) {
        TEAM.forEach(function (team) {
          combos.push({ bu: bu, mid: mid, team: team });
        });
      });
    });

    var used = Object.create(null);
    rows.forEach(function (r) { used[r.name] = true; });

    for (var i = rows.length; rows.length < 262; i++) {
      var c = combos[i % combos.length];
      var round = Math.floor(i / combos.length);
      var team = round === 0 ? c.team : c.team + (round + 1);
      var name = c.bu.name + '-' + c.mid + '-' + team;
      if (used[name]) continue;
      used[name] = true;
      rows.push({
        id: rows.length + 1,
        name: name,
        org: c.bu.root + '/' + c.mid + '/' + c.mid + '-' + team,
        admins: USERS[i % USERS.length] + '、' + USERS[(i + 1 + (i % (USERS.length - 1))) % USERS.length],
        groups: i % 11,
        // 构造部分「无标签」结算单元，用于验证无标签筛选
        tagId: (i % 6 === 0) ? null : unitTagIdOf(unitTagOf(name, c.bu.root + '/' + c.mid + '/' + c.mid + '-' + team, i))
      });
    }
    return rows;
  }

  var UNITS = buildUnits();

  /* ==========================================================
     数据：资源组
     ========================================================== */
  // 前 10 条与线上第 1 页一致
  var RG_SEED = [
    ['AI_NATIVE_PET', 6560, 6, '智慧生活-产品线中心-儿童穿戴业务'],
    ['AIcoding资源组', 6559, 2, '互联网产品事业群-PC安全与办公事业部-PC安全卫士'],
    ['智汇云-系统运维部-智企专用资源组', 6557, 0, '智汇云-系统运维部'],
    ['效能工程部-AIcoding-智企资源组', 6556, 0, '效能工程部-AIcoding'],
    ['智汇云-网关系统', 6555, 8, '智汇云-应用平台部'],
    ['医疗fed项目', 6550, 1, '互联网-安全云-企业安全云产品-总部安全运营中心'],
    ['新DB资源映射', 6549, 2, '智汇云-基础架构部-中间件'],
    ['产品测试资源组', 6547, 2, '智汇云-云平台部-裸金属'],
    ['test资源组', 6545, 0, '智汇云-基础架构部-中间件'],
    ['大数据离线计算资源组', 6544, 12, '智汇云-系统部-大数据']
  ];

  var RG_PREFIX = ['智汇云', '互联网', '数字安全', '技术中台', '职能平台', '智慧生活', '效能工程部'];
  var RG_SUFFIX = [
    '测试资源组', '生产资源组', '预发资源组', '灰度资源组', '离线计算资源组',
    '在线服务资源组', '容器资源组', '存储资源组', '网关资源组', '大数据资源组',
    '算法训练资源组', '日志采集资源组'
  ];

  /* ---------- 资源组标签：归属在结算单元下 ---------- */
  // 资源组标签用来把多个资源组标记成一组，便于筛选与展示。
  // 标签归属在某个结算单元下（以结算单元名称关联），不同结算单元下的标签可以重名；
  // 一个资源组对应 1 个标签（可为空），且只能选择其所属结算单元下的标签。
  var RG_TAG_NAMES = [
    'AI大模型', 'Web服务', '大数据', '容器', '存储', '网关', '数据库',
    '中间件', '离线计算', '在线服务', '日志采集', '算法训练',
    '测试', '生产', '预发', '灰度', '安全合规', '交付支持', '客户成功'
  ];
  // 各结算单元共有的通用标签（构造跨结算单元重名场景）
  var RG_TAG_COMMON = ['测试', '生产', '大数据'];
  var rgTagSeq = 1;
  var rgTags = [];

  // 为某个结算单元初始化一批标签：通用标签 + 按序轮转的特色标签
  function seedRgTagsOfUnit(unit, ui) {
    var extras = RG_TAG_NAMES.filter(function (n) { return RG_TAG_COMMON.indexOf(n) < 0; });
    var names = RG_TAG_COMMON.slice();
    for (var k = 0; k < 2; k++) {
      names.push(extras[(ui * 2 + k) % extras.length]);
    }
    names.forEach(function (n) {
      rgTags.push({ id: rgTagSeq++, name: n, unit: unit });
    });
  }

  function findRgTag(tagId) {
    for (var i = 0; i < rgTags.length; i++) {
      if (rgTags[i].id === tagId) return rgTags[i];
    }
    return null;
  }
  function rgTagName(tagId) {
    var t = findRgTag(tagId);
    return t ? t.name : null;
  }
  // 某结算单元下的全部标签
  function rgTagsOfUnit(unit) {
    if (!unit) return [];
    return rgTags.filter(function (t) { return t.unit === unit; });
  }
  // 当前已拥有标签的结算单元（去重、排序），用于抽屉筛选与批量分组
  function rgTagUnits() {
    var seen = Object.create(null);
    var list = [];
    rgTags.forEach(function (t) {
      if (seen[t.unit]) return;
      seen[t.unit] = true;
      list.push(t.unit);
    });
    return list.sort();
  }
  // 统计某个标签关联的资源组数
  function rgTagCount(tagId) {
    var n = 0;
    GROUPS.forEach(function (g) { if (g.tagId === tagId) n++; });
    return n;
  }
  // 构造数据用：在资源组所属结算单元下挑一个标签，取不到按序轮转兜底
  function pickRgTagId(name, unit, i) {
    var list = rgTagsOfUnit(unit);
    if (!list.length) return null;
    var want = rgTagOf(name, unit, i);
    for (var j = 0; j < list.length; j++) {
      if (list[j].name === want) return list[j].id;
    }
    return list[i % list.length].id;
  }

  // 按名称/所属单元推断唯一标签，取不到再按序轮转兜底
  function rgTagOf(name, unit, i) {
    if (name.indexOf('AIcoding') > -1 || unit.indexOf('AI') > -1) return 'AI大模型';
    if (name.indexOf('大数据') > -1 || name.indexOf('离线') > -1) return '大数据';
    if (name.indexOf('容器') > -1) return '容器';
    if (name.indexOf('存储') > -1) return '存储';
    if (name.indexOf('网关') > -1) return '网关';
    if (name.indexOf('日志') > -1) return '日志采集';
    if (name.indexOf('算法') > -1) return '算法训练';
    if (name.indexOf('测试') > -1 || name.indexOf('test') > -1) return '测试';
    if (name.indexOf('生产') > -1) return '生产';
    if (name.indexOf('预发') > -1) return '预发';
    if (name.indexOf('灰度') > -1) return '灰度';
    if (unit.indexOf('中间件') > -1) return '中间件';
    if (name.indexOf('医疗') > -1) return '交付支持';
    return RG_TAG_NAMES[i % RG_TAG_NAMES.length];
  }

  function buildGroups() {
    var rows = RG_SEED.map(function (r, i) {
      return {
        id: i + 1, name: r[0], gid: r[1], count: r[2], unit: r[3],
        tagId: null, _noTag: false
      };
    });

    var used = Object.create(null);
    rows.forEach(function (r) { used[r.name] = true; });

    // 生成的资源组集中在有限的结算单元内，
    // 保证「一个标签关联多个资源组」的场景可见，标签总量也可控
    var unitPool = [];
    rows.forEach(function (r) {
      if (unitPool.indexOf(r.unit) < 0) unitPool.push(r.unit);
    });
    UNITS.slice(0, 12).forEach(function (u) {
      if (unitPool.indexOf(u.name) < 0) unitPool.push(u.name);
    });

    var nextId = 6543;
    for (var i = 0; rows.length < 186; i++) {
      var prefix = RG_PREFIX[i % RG_PREFIX.length];
      var suffix = RG_SUFFIX[Math.floor(i / RG_PREFIX.length) % RG_SUFFIX.length];
      var round = Math.floor(i / (RG_PREFIX.length * RG_SUFFIX.length));
      var name = prefix + '-' + suffix + (round === 0 ? '' : round + 1);
      if (used[name]) continue;
      used[name] = true;
      var unit = unitPool[i % unitPool.length];
      rows.push({
        id: rows.length + 1,
        name: name,
        gid: nextId--,
        count: i % 15,
        unit: unit,
        tagId: null,
        // 构造部分「无标签」资源组，用于验证无标签筛选
        _noTag: i % 5 === 0
      });
    }

    // 为资源组中出现过的结算单元初始化标签，再给资源组挂上本单元下的标签
    var seenUnit = Object.create(null);
    var units = [];
    rows.forEach(function (r) {
      if (seenUnit[r.unit]) return;
      seenUnit[r.unit] = true;
      units.push(r.unit);
    });
    units.sort().forEach(seedRgTagsOfUnit);
    rows.forEach(function (r, k) {
      r.tagId = r._noTag ? null : pickRgTagId(r.name, r.unit, k);
      delete r._noTag;
    });
    return rows;
  }

  var GROUPS = buildGroups();

  /* ==========================================================
     数据：资源（测试数据）
     ========================================================== */
  // 每个资源挂在一个已有资源组下，所属结算单元与资源组保持一致
  var RES_PRODUCTS = [
    { name: '云服务器 ECS', prefix: 'i', cat: '计算' },
    { name: '负载均衡 SLB', prefix: 'lb', cat: '网络' },
    { name: '私有网络 VPC', prefix: 'vpc', cat: '网络' },
    { name: '容器引擎 CCE', prefix: 'cce', cat: '容器' },
    { name: '弹性公网 EIP', prefix: 'eip', cat: '网络' },
    { name: '云硬盘 CDS', prefix: 'vol', cat: '存储' },
    { name: '对象存储 OBS', prefix: 'obs', cat: '存储' },
    { name: '分布式数据库 TiDB', prefix: 'tidb', cat: '数据库' },
    { name: 'Redis 缓存', prefix: 'redis', cat: '数据库' },
    { name: 'Web 应用防火墙', prefix: 'waf', cat: '安全' }
  ];
  var RES_REGIONS = ['华北-北京', '华北-张家口', '华东-上海', '华东-杭州', '华南-广州', '华中-武汉', '西南-成都'];
  var RES_ROLE = ['web', 'api', 'db', 'cache', 'gateway', 'worker', 'log', 'test', 'prod', 'gray', 'master', 'node'];
  var RES_TIERS = ['prod', 'pre', 'gray', 'dev', 'test', 'prod', 'prod'];
  var RES_COUNT = 137;

  // 固定种子的伪随机数，保证每次刷新数据一致
  function resRandom(seed) {
    var s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = s * 16807 % 2147483647;
      return (s - 1) / 2147483646;
    };
  }
  function resHex(rand, len) {
    var chars = '0123456789abcdef';
    var out = '';
    for (var i = 0; i < len; i++) out += chars[Math.floor(rand() * 16)];
    return out;
  }
  function resPad(n) { return n < 10 ? '0' + n : String(n); }
  function resFormatTime(d) {
    return d.getFullYear() + '-' + resPad(d.getMonth() + 1) + '-' + resPad(d.getDate()) + ' ' +
      resPad(d.getHours()) + ':' + resPad(d.getMinutes()) + ':' + resPad(d.getSeconds());
  }

  function buildResources() {
    var rand = resRandom(20261222);
    var rows = [];
    // 资源组池：前 10 个种子资源组至少各有 1 条资源，其余随机分散
    var groupPool = GROUPS.slice(0, 40);
    for (var i = 0; i < RES_COUNT; i++) {
      var p = RES_PRODUCTS[i < RES_PRODUCTS.length ? i : Math.floor(rand() * RES_PRODUCTS.length)];
      var g = groupPool[i < RES_PRODUCTS.length ? i : Math.floor(rand() * groupPool.length)];
      var role = RES_ROLE[Math.floor(rand() * RES_ROLE.length)];
      var tier = RES_TIERS[Math.floor(rand() * RES_TIERS.length)];
      var idx = 100 + Math.floor(rand() * 900);
      var name = role + '-' + tier + '-' + resPad(idx) + (i % 7 === 0 ? '-bak' : '');
      // 创建时间落在 2024-01 ~ 2026-12 之间
      var created = new Date(2024, 0, 1).getTime() + Math.floor(rand() * (Date.UTC(2026, 11, 20) - Date.UTC(2024, 0, 1)));
      rows.push({
        id: i + 1,
        name: name,
        rid: p.prefix + '-' + resHex(rand, 8),
        product: p.name,
        unit: g.unit,
        group: g.name,
        groupId: g.gid,
        region: RES_REGIONS[Math.floor(rand() * RES_REGIONS.length)],
        cat: p.cat,
        createdAt: created,
        createTime: resFormatTime(new Date(created))
      });
    }
    // 让名称在全局更容易区分：追加序号后缀（首个保留原名）
    var used = Object.create(null);
    rows.forEach(function (r, k) {
      if (used[r.name]) r.name = r.name + '-' + resPad(k + 1);
      used[r.name] = true;
    });
    return rows;
  }

  var RESOURCES = buildResources();

  /* ==========================================================
     通用列表控制器
     ========================================================== */
  function createList(cfg) {
    var state = { keyword: '', extra: '', tag: '', page: 1, pageSize: 10 };
    var pageRows = [];
    var tbody = $(cfg.tbody);
    var emptyTip = $(cfg.emptyTip);
    var searchInput = $(cfg.searchInput);
    var pager = $(cfg.pager);
    var jumpInput = $(cfg.jumpInput);

    function filtered() {
      var kw = state.keyword.trim().toLowerCase();
      return cfg.data.filter(function (r) {
        if (kw && !cfg.match(r, kw)) return false;
        if (state.extra && !cfg.matchExtra(r, state.extra)) return false;
        if (state.tag && !cfg.matchTag(r, state.tag)) return false;
        if (cfg.filter && !cfg.filter(r)) return false;
        return true;
      });
    }

    // 分页按钮：首页、当前页附近、末页，超出用 … 折叠
    function pageNumbers(totalPages) {
      if (totalPages <= 7) {
        return Array.apply(null, { length: totalPages }).map(function (_, i) { return i + 1; });
      }
      var cur = state.page;
      if (cur <= 4) return [1, 2, 3, 4, 5, '...', totalPages];
      if (cur >= totalPages - 3) {
        return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
      }
      return [1, '...', cur - 1, cur, cur + 1, '...', totalPages];
    }

    function renderPager(totalPages) {
      pager.innerHTML = pageNumbers(totalPages).map(function (p) {
        if (p === '...') return '<button class="page-btn dots" type="button" disabled>•••</button>';
        return '<button class="page-btn' + (p === state.page ? ' active' : '') +
          '" type="button" data-page="' + p + '">' + p + '</button>';
      }).join('');
    }

    function render() {
      var list = filtered();
      var total = list.length;
      var totalPages = Math.max(1, Math.ceil(total / state.pageSize));
      if (state.page > totalPages) state.page = totalPages;

      var start = (state.page - 1) * state.pageSize;
      pageRows = list.slice(start, start + state.pageSize);
      tbody.innerHTML = pageRows.map(cfg.row).join('');

      emptyTip.hidden = total !== 0;
      $(cfg.totalCount).textContent = total;
      $(cfg.currentPage).textContent = state.page;
      $(cfg.totalPages).textContent = totalPages;
      $(cfg.prevPage).disabled = state.page <= 1;
      $(cfg.nextPage).disabled = state.page >= totalPages;

      renderPager(totalPages);
      if (cfg.afterRender) cfg.afterRender(pageRows);
    }

    function doSearch() {
      state.keyword = searchInput.value;
      state.page = 1;
      render();
    }

    if (cfg.searchBtn) $(cfg.searchBtn).addEventListener('click', doSearch);
    if (cfg.liveSearch) {
      searchInput.addEventListener('input', doSearch);
    } else {
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') doSearch();
      });
    }

    pager.addEventListener('click', function (e) {
      var btn = e.target.closest('.page-btn[data-page]');
      if (!btn) return;
      state.page = parseInt(btn.dataset.page, 10);
      render();
    });

    $(cfg.prevPage).addEventListener('click', function () {
      if (state.page > 1) { state.page--; render(); }
    });

    $(cfg.nextPage).addEventListener('click', function () {
      state.page++;
      render();
    });

    $(cfg.pageSize).addEventListener('change', function (e) {
      state.pageSize = parseInt(e.target.value, 10);
      state.page = 1;
      render();
    });

    jumpInput.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var n = parseInt(jumpInput.value, 10);
      if (!isNaN(n) && n >= 1) { state.page = n; render(); }
      jumpInput.value = '';
    });

    if (cfg.extraSelect) {
      var sel = $(cfg.extraSelect);
      sel.classList.add('placeholder');
      sel.addEventListener('change', function () {
        state.extra = sel.value;
        sel.classList.toggle('placeholder', !sel.value);
        state.page = 1;
        render();
      });
    }

    // 可搜索标签下拉：选项由 cfg.tagOptions() 动态提供（标签可增删改）
    var resetTagFilter = null;
    var setTagFilter = null;
    if (cfg.tagSelect) {
      var tsel = $(cfg.tagSelect);
      var tbox = $(cfg.tagBox);
      var tclear = $(cfg.tagClear);
      var optionsOf = function () {
        return typeof cfg.tagOptions === 'function' ? cfg.tagOptions() : cfg.tagOptions;
      };
      var optionHtml = function (list, withNone) {
        var none = withNone
          ? '<div class="tag-option tag-option-none" data-tag="__none__">无标签</div>'
          : '';
        return none + list.map(function (t) {
          return '<div class="tag-option" data-tag="' + escapeHtml(t.id) + '">' + escapeHtml(t.name) + '</div>';
        }).join('');
      };
      resetTagFilter = function () {
        state.tag = '';
        tsel.value = '';
        tsel.classList.add('placeholder');
        if (tclear) tclear.hidden = true;
      };
      // 程序化选中标签（点击标签关联数跳转筛选时使用）
      setTagFilter = function (tagId) {
        var opts = optionsOf();
        var name = '';
        for (var i = 0; i < opts.length; i++) {
          if (String(opts[i].id) === String(tagId)) { name = opts[i].name; break; }
        }
        state.tag = String(tagId);
        tsel.value = name;
        tsel.classList.remove('placeholder');
        if (tclear) tclear.hidden = false;
        tbox.hidden = true;
        state.page = 1;
        render();
      };
      tsel.addEventListener('input', function () {
        var q = tsel.value.trim().toLowerCase();
        tbox.innerHTML = '';
        if (!q) { tbox.hidden = true; return; }
        var hits = optionsOf().filter(function (t) { return t.name.toLowerCase().indexOf(q) > -1; });
        tbox.innerHTML = hits.length ? optionHtml(hits, false) : '<div class="tag-option empty">无匹配标签</div>';
        tbox.hidden = false;
      });
      tbox.addEventListener('click', function (e) {
        var opt = e.target.closest('.tag-option[data-tag]');
        if (!opt) return;
        state.tag = opt.dataset.tag;
        tsel.value = opt.textContent;
        tsel.classList.remove('placeholder');
        if (tclear) tclear.hidden = false;
        tbox.hidden = true;
        state.page = 1;
        render();
      });
      tsel.addEventListener('focus', function () {
        if (!tsel.value) {
          tbox.innerHTML = optionHtml(optionsOf(), true);
          tbox.hidden = false;
        }
      });
      tsel.addEventListener('keydown', function (e) { if (e.key === 'Enter') tbox.hidden = true; });
      if (tclear) {
        tclear.addEventListener('click', function () {
          resetTagFilter();
          state.page = 1;
          render();
        });
      }
      document.addEventListener('click', function (e) {
        if (tbox.hidden) return;
        if (e.target.closest('.tag-select')) return;
        tbox.hidden = true;
      });
    }

    render();
    return {
      render: render,
      setPage: function (p) { state.page = p; render(); },
      pageRows: function () { return pageRows; },
      currentTag: function () { return state.tag; },
      resetTag: function () { if (resetTagFilter) resetTagFilter(); },
      setTag: function (tagId) { if (setTagFilter) setTagFilter(tagId); }
    };
  }

  /* ---------- 视图 1：结算单元 ---------- */
  // 标签筛选下拉：标签可增删改，因此每次变更后重建选项
  function fillUnitTagOptions() {
    var sel = $('su-tag-filter');
    var cur = sel.value;
    sel.innerHTML = '<option value="">请选择标签</option>' +
      '<option value="__none__">无标签</option>' +
      unitTags.map(function (t) {
        return '<option value="' + t.id + '">' + escapeHtml(t.name) + '</option>';
      }).join('');
    // 原选中标签若已被移除，回落到「全部」；「无标签」为固定筛选项
    var exists = cur === '__none__' || !!findUnitTag(parseInt(cur, 10));
    var next = exists ? cur : '';
    sel.value = next;
    sel.classList.toggle('placeholder', !next);
    // 下拉值发生变化时（标签被移除导致回落），同步列表内部筛选状态
    if (next !== cur) sel.dispatchEvent(new Event('change'));
    return next;
  }
  fillUnitTagOptions();

  // 已选中的结算单元 id（跨分页保留）
  var selectedUnits = Object.create(null);
  var selectedCount = 0;

  var checkAll = $('su-check-all');
  var batchBar = $('su-batch-bar');

  var suList = createList({
    data: UNITS,
    tbody: 'table-body',
    emptyTip: 'empty-tip',
    searchInput: 'search-input',
    searchBtn: 'search-btn',
    pager: 'pager',
    jumpInput: 'jump-input',
    pageSize: 'page-size',
    totalCount: 'total-count',
    currentPage: 'current-page',
    totalPages: 'total-pages',
    prevPage: 'prev-page',
    nextPage: 'next-page',
    extraSelect: 'su-tag-filter',
    match: function (r, kw) { return r.name.toLowerCase().indexOf(kw) > -1; },
    matchExtra: function (r, tagId) {
      if (tagId === '__none__') return r.tagId == null;
      return String(r.tagId) === String(tagId);
    },
    row: function (r) {
      var name = unitTagName(r.tagId);
      return '<tr' + (selectedUnits[r.id] ? ' class="row-selected"' : '') + '>' +
        '<td class="col-check">' +
        '<label class="chk"><input type="checkbox" class="su-row-check" data-id="' + r.id + '"' +
        (selectedUnits[r.id] ? ' checked' : '') + ' aria-label="选择 ' + escapeHtml(r.name) + '">' +
        '<span class="chk-box"></span></label>' +
        '</td>' +
        '<td>' + escapeHtml(r.name) + '</td>' +
        '<td>' + (name ? '<span class="tag-chip">' + escapeHtml(name) + '</span>' : '<span class="tag-none">-</span>') + '</td>' +
        '<td>' + escapeHtml(r.org) + '</td>' +
        '<td>' + escapeHtml(r.admins) + '</td>' +
        '<td class="col-num"><a class="link-num" href="#">' + r.groups + '</a></td>' +
        '</tr>';
    },
    afterRender: function (rows) { syncCheckAll(rows); }
  });

  /* ---------- 结算单元：勾选与批量操作 ---------- */
  // 全选框状态跟随当前页：全选 / 半选 / 未选
  function syncCheckAll(rows) {
    var hit = rows.filter(function (r) { return selectedUnits[r.id]; }).length;
    checkAll.checked = rows.length > 0 && hit === rows.length;
    checkAll.indeterminate = hit > 0 && hit < rows.length;
    checkAll.disabled = rows.length === 0;
  }

  function syncBatchBar() {
    $('su-selected-count').textContent = selectedCount;
    batchBar.hidden = selectedCount === 0;
  }

  function setSelected(id, on) {
    if (on && !selectedUnits[id]) { selectedUnits[id] = true; selectedCount++; }
    else if (!on && selectedUnits[id]) { delete selectedUnits[id]; selectedCount--; }
  }

  function clearSelection() {
    selectedUnits = Object.create(null);
    selectedCount = 0;
    syncBatchBar();
    suList.render();
  }

  $('table-body').addEventListener('change', function (e) {
    var box = e.target.closest('.su-row-check');
    if (!box) return;
    setSelected(parseInt(box.dataset.id, 10), box.checked);
    box.closest('tr').classList.toggle('row-selected', box.checked);
    syncCheckAll(suList.pageRows());
    syncBatchBar();
  });

  checkAll.addEventListener('change', function () {
    var on = checkAll.checked;
    suList.pageRows().forEach(function (r) { setSelected(r.id, on); });
    syncBatchBar();
    suList.render();
  });

  $('su-clear-select').addEventListener('click', clearSelection);

  /* ---------- Toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    $('toast-text').textContent = msg;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $('toast').hidden = true; }, 2200);
  }

  /* ---------- 确认弹窗（通用） ---------- */
  // opts: { title, okText, danger, hideCancel, onCancel }
  // danger=false 时确定按钮走主色（用于「确定修改」这类非危险操作）
  var confirmAction = null;
  var confirmCancelAction = null;
  function openConfirm(text, onOk, opts) {
    opts = opts || {};
    var ok = $('confirm-ok');
    $('confirm-title').textContent = opts.title || '移除标签';
    $('confirm-text').innerHTML = text;
    ok.textContent = opts.okText || '确定移除';
    ok.classList.toggle('btn-danger', opts.danger !== false);
    ok.classList.toggle('btn-primary', opts.danger === false);
    $('confirm-cancel').hidden = !!opts.hideCancel;
    confirmAction = onOk;
    confirmCancelAction = opts.onCancel || null;
    $('confirm-mask').hidden = false;
  }
  // silent=true 表示由「确定」触发，不再回调 onCancel
  function closeConfirm(silent) {
    var fn = confirmCancelAction;
    $('confirm-mask').hidden = true;
    confirmAction = null;
    confirmCancelAction = null;
    if (!silent && fn) fn();
  }
  $('confirm-cancel').addEventListener('click', function () { closeConfirm(); });
  $('confirm-close').addEventListener('click', function () { closeConfirm(); });
  $('confirm-ok').addEventListener('click', function () {
    var fn = confirmAction;
    closeConfirm(true);
    if (fn) fn();
  });
  $('confirm-mask').addEventListener('click', function (e) {
    if (e.target === $('confirm-mask')) closeConfirm();
  });

  /* ---------- 标签管理抽屉（结算单元 / 资源组共用） ---------- */
  // 两类标签的数据结构一致（{id,name} 实体 + 行上的 tagId），
  // 差异收敛到 scope 里，抽屉与批量弹框因此可以完全复用。
  var SCOPES = {
    unit: {
      key: 'unit',
      entity: '结算单元',
      tip: '标签用于标识结算单元的内外属性、部门属性等，建议控制在 10 个以内。' +
        '一个结算单元只能设置 1 个标签，一个标签可关联多个结算单元。',
      maxLen: 12,
      tags: function () { return unitTags; },
      find: findUnitTag,
      count: unitTagCount,
      add: function (name) { unitTags.push({ id: unitTagSeq++, name: name }); },
      rename: function (id, name) { findUnitTag(id).name = name; },
      remove: function (id) {
        UNITS.forEach(function (u) { if (u.tagId === id) u.tagId = null; });
        unitTags = unitTags.filter(function (t) { return t.id !== id; });
      },
      assign: function (tagId) {
        UNITS.forEach(function (u) { if (selectedUnits[u.id]) u.tagId = tagId; });
      },
      selectedCount: function () { return selectedCount; },
      clearSelection: function () { clearSelection(); },
      refresh: function () { fillUnitTagOptions(); suList.render(); }
    },
    rg: {
      key: 'rg',
      entity: '资源组',
      tip: '资源组标签归属在结算单元下，不同结算单元下的标签可以重名。' +
        '一个资源组只能设置 1 个标签，一个标签可关联多个资源组。',
      maxLen: 12,
      // 该实体的标签带结算单元维度：抽屉列表展示结算单元列、支持筛选
      hasUnit: true,
      unitName: function (unit) { return unit || '-'; },
      units: rgTagUnits,
      tags: function () { return rgTags; },
      find: findRgTag,
      count: rgTagCount,
      add: function (name, unit) { rgTags.push({ id: rgTagSeq++, name: name, unit: unit }); },
      rename: function (id, name, unit) {
        var t = findRgTag(id);
        t.name = name;
        if (unit != null) t.unit = unit;
      },
      remove: function (id) {
        GROUPS.forEach(function (g) { if (g.tagId === id) g.tagId = null; });
        rgTags = rgTags.filter(function (t) { return t.id !== id; });
      },
      assign: function (tagId) {
        GROUPS.forEach(function (g) { if (selectedGroups[g.id]) g.tagId = tagId; });
      },
      selectedCount: function () { return rgSelectedCount; },
      clearSelection: function () { clearRgSelection(); },
      refresh: function () {
        // 当前筛选标签若被移除，下拉回落到「全部」；「无标签」为固定筛选项，不回落
        var cur = rgList.currentTag();
        if (cur && cur !== '__none__' && !findRgTag(parseInt(cur, 10))) rgList.resetTag();
        rgList.render();
      }
    }
  };

  var tagScope = SCOPES.unit;   // 抽屉/弹框当前作用的实体
  var tagSearchKeyword = '';    // 抽屉内标签名称搜索关键字
  var tagUnitFilter = '';       // 抽屉内归属结算单元筛选（仅资源组标签）

  function tagFilteredTags() {
    var kw = tagSearchKeyword.trim().toLowerCase();
    var unit = tagScope.hasUnit ? tagUnitFilter : '';
    if (!kw && !unit) return tagScope.tags();
    return tagScope.tags().filter(function (t) {
      if (kw && t.name.toLowerCase().indexOf(kw) < 0) return false;
      if (unit && t.unit !== unit) return false;
      return true;
    });
  }

  function renderTagList() {
    var box = $('tag-list');
    var withUnit = !!tagScope.hasUnit;
    var list = tagFilteredTags();
    box.classList.toggle('has-dept', withUnit);
    box.innerHTML = list.map(function (t) {
      var n = tagScope.count(t.id);
      var unitCell = withUnit
        ? '<span class="tag-item-dept" title="' + escapeHtml(t.unit || '-') + '">' + escapeHtml(t.unit || '-') + '</span>'
        : '';
      return '<li class="tag-item" data-id="' + t.id + '">' +
        '<span class="tag-item-name"><span class="tag-chip">' + escapeHtml(t.name) + '</span></span>' +
        unitCell +
        '<span class="tag-item-count" data-act="count" title="筛选关联的' + tagScope.entity + '">' + n + ' 个</span>' +
        '<div class="tag-item-ops">' +
        '<button class="btn-link" data-act="edit" type="button">编辑</button>' +
        '<button class="btn-link danger" data-act="remove" type="button">移除</button>' +
        '</div></li>';
    }).join('');
    // 有筛选条件时提示「无匹配标签」，无条件时提示「暂无标签」
    $('tag-list-empty').textContent = (tagSearchKeyword.trim() || (tagScope.hasUnit && tagUnitFilter))
      ? '无匹配标签'
      : '暂无标签，请先添加';
    $('tag-list-empty').hidden = list.length > 0;
  }

  // 标签变更后：抽屉列表、筛选控件、表格标签列同步刷新
  function refreshAfterTagChange() {
    renderTagList();
    tagScope.refresh();
  }

  function openDrawer(scope) {
    tagScope = scope;
    tagSearchKeyword = '';
    tagUnitFilter = '';
    $('tag-search-input').value = '';
    $('tag-drawer-title').textContent = scope.entity + '标签管理';
    $('tag-drawer-tip').textContent = scope.tip;
    $('tag-list-head-right').textContent = '关联' + scope.entity;
    $('tag-list-empty').textContent = '暂无标签，请先添加';

    // 结算单元筛选下拉：仅对资源组标签显示
    var unitRow = $('tag-dept-filter-row');
    var unitSel = $('tag-dept-filter');
    var headUnit = $('tag-list-head-dept');
    if (scope.hasUnit) {
      unitSel.innerHTML = '<option value="">全部结算单元</option>' +
        scope.units().map(function (u) {
          return '<option value="' + escapeHtml(u) + '">' + escapeHtml(u) + '</option>';
        }).join('');
      unitSel.value = '';
      unitRow.hidden = false;
      headUnit.hidden = false;
    } else {
      unitRow.hidden = true;
      headUnit.hidden = true;
    }

    renderTagList();
    $('tag-mask').hidden = false;
    $('tag-drawer').hidden = false;
  }
  function closeDrawer() {
    $('tag-drawer').hidden = true;
    $('tag-mask').hidden = true;
  }

  $('su-tag-manage').addEventListener('click', function () { openDrawer(SCOPES.unit); });
  $('rg-tag-manage').addEventListener('click', function () { openDrawer(SCOPES.rg); });
  $('tag-drawer-close').addEventListener('click', closeDrawer);
  $('tag-mask').addEventListener('click', closeDrawer);

  // 标签管理抽屉：按标签名称搜索
  $('tag-search-btn').addEventListener('click', function () {
    tagSearchKeyword = $('tag-search-input').value;
    renderTagList();
  });
  $('tag-search-input').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      tagSearchKeyword = $('tag-search-input').value;
      renderTagList();
    }
  });

  // 标签管理抽屉：按归属结算单元筛选（仅资源组标签）
  $('tag-dept-filter').addEventListener('change', function () {
    tagUnitFilter = this.value;
    this.classList.toggle('placeholder', !this.value);
    renderTagList();
  });

  /* ---------- 标签名称弹窗：添加 / 编辑共用 ---------- */
  var tagNameMode = 'add';      // 'add' | 'edit'
  var tagNameEditId = null;     // 编辑时的标签 id

  function showTagNameError(msg) {
    $('tag-name-error').textContent = msg;
    $('tag-name-error').hidden = !msg;
  }

  // 填充结算单元选择下拉（仅资源组标签弹窗）
  // 需求4：编辑标签时归属结算单元不可修改，下拉置灰只读
  function fillTagNameUnitOptions(selectedUnit, readonly) {
    var unitRow = $('tag-name-dept-row');
    var hintRow = $('tag-name-dept-hint-row');
    var sel = $('tag-name-dept');
    if (tagScope.hasUnit) {
      sel.innerHTML = '<option value="">请选择归属结算单元</option>' +
        tagScope.units().map(function (u) {
          return '<option value="' + escapeHtml(u) + '">' + escapeHtml(u) + '</option>';
        }).join('');
      sel.value = selectedUnit || '';
      sel.disabled = !!readonly;
      unitRow.hidden = false;
      if (hintRow) hintRow.hidden = !readonly;
    } else {
      unitRow.hidden = true;
      sel.disabled = false;
      if (hintRow) hintRow.hidden = true;
    }
  }

  function openTagNameModal(mode, id) {
    tagNameMode = mode;
    tagNameEditId = id;
    showTagNameError('');
    $('tag-name-dept-error').textContent = '';
    $('tag-name-dept-error').hidden = true;
    $('tag-name-title').textContent = mode === 'edit' ? '编辑标签' : '添加标签';
    var input = $('tag-name-input');
    input.maxLength = tagScope.maxLen;
    var editUnit = null;
    if (mode === 'edit' && id) {
      var t = tagScope.find(id);
      input.value = t ? t.name : '';
      editUnit = t ? (t.unit || null) : null;
    } else {
      input.value = '';
    }
    fillTagNameUnitOptions(editUnit, mode === 'edit');
    $('tag-name-mask').hidden = false;
    setTimeout(function () { input.focus(); if (mode === 'edit') input.select(); }, 0);
  }

  function closeTagNameModal() {
    $('tag-name-mask').hidden = true;
  }

  function tagNameError(name, unit, exceptId) {
    var list = tagScope.tags();
    if (!name) return '请输入标签名称';
    if (name.length > tagScope.maxLen) return '标签名称不超过 ' + tagScope.maxLen + ' 个字符';
    // 同结算单元内名称唯一；不同结算单元允许重名
    for (var i = 0; i < list.length; i++) {
      if (list[i].name === name && list[i].id !== exceptId) {
        if (!tagScope.hasUnit) return '标签名称已存在';
        if (unit && list[i].unit === unit) return '该结算单元下标签名称已存在';
      }
    }
    return '';
  }

  function submitTagName() {
    var input = $('tag-name-input');
    var name = input.value.trim();
    var unit = tagScope.hasUnit ? ($('tag-name-dept').value || null) : null;
    // 需求4：编辑态归属结算单元只读，始终沿用原值
    if (tagScope.hasUnit && tagNameMode === 'edit' && tagNameEditId) {
      var cur = tagScope.find(tagNameEditId);
      if (cur) unit = cur.unit || null;
    }

    // 带结算单元维度时，结算单元必填
    if (tagScope.hasUnit && !unit) {
      $('tag-name-dept-error').textContent = '请选择归属结算单元';
      $('tag-name-dept-error').hidden = false;
      return;
    }
    var err = tagNameError(name, unit, tagNameMode === 'edit' ? tagNameEditId : null);
    if (err) { showTagNameError(err); return; }

    if (tagNameMode === 'edit') {
      tagScope.rename(tagNameEditId, name, unit);
      closeTagNameModal();
      refreshAfterTagChange();
      toast('标签已更新为「' + name + '」');
    } else {
      tagScope.add(name, unit);
      closeTagNameModal();
      refreshAfterTagChange();
      toast('标签「' + name + '」已添加');
    }
  }

  $('tag-add-btn').addEventListener('click', function () { openTagNameModal('add', null); });
  $('tag-name-confirm').addEventListener('click', submitTagName);
  $('tag-name-cancel').addEventListener('click', closeTagNameModal);
  $('tag-name-close').addEventListener('click', closeTagNameModal);
  $('tag-name-mask').addEventListener('click', function (e) {
    if (e.target === $('tag-name-mask')) closeTagNameModal();
  });
  $('tag-name-input').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') submitTagName();
  });
  $('tag-name-input').addEventListener('input', function () { showTagNameError(''); });

  // 点击标签关联数量：关闭抽屉，跳转到对应列表并按该标签筛选
  function filterByTagFromDrawer(id) {
    closeDrawer();
    var scope = tagScope;
    if (scope.key === 'rg') {
      showView('resourcegroup', '资源组管理');
      var links = document.querySelectorAll('.menu-link');
      links.forEach(function (n) { n.classList.toggle('active', n.dataset.page === 'resourcegroup'); });
      rgList.setTag(id);
    } else {
      showView('settlementunit', '结算单元');
      var menu = document.querySelectorAll('.menu-link');
      menu.forEach(function (n) { n.classList.toggle('active', n.dataset.page === 'settlementunit'); });
      var sel = $('su-tag-filter');
      sel.value = String(id);
      sel.classList.toggle('placeholder', false);
      sel.dispatchEvent(new Event('change'));
    }
  }

  $('tag-list').addEventListener('click', function (e) {
    var count = e.target.closest('.tag-item-count[data-act="count"]');
    if (count) {
      var li = count.closest('.tag-item');
      filterByTagFromDrawer(parseInt(li.dataset.id, 10));
      return;
    }
    var btn = e.target.closest('button[data-act]');
    if (!btn) return;
    var li = btn.closest('.tag-item');
    var id = parseInt(li.dataset.id, 10);
    var act = btn.dataset.act;

    if (act === 'edit') {
      openTagNameModal('edit', id);
      return;
    }
    if (act === 'remove') {
      var scope = tagScope;
      var tag = scope.find(id);
      var n = scope.count(id);
      var msg = n > 0
        ? '标签「' + escapeHtml(tag.name) + '」已关联 <b>' + n + '</b> 个' + scope.entity +
          '。移除后仅解除该标签与这些' + scope.entity + '的关联关系，' +
          scope.entity + '本身不会被删除，确认移除？'
        : '确认移除标签「' + escapeHtml(tag.name) + '」？移除后仅解除该标签与' +
          scope.entity + '的关联关系，' + scope.entity + '本身不会被删除。';
      openConfirm(msg, function () {
        scope.remove(id);
        refreshAfterTagChange();
        toast('标签「' + tag.name + '」已移除');
      });
    }
  });

  /* ---------- 批量设置标签（结算单元 / 资源组共用） ---------- */
  var batchScope = SCOPES.unit;

  function openBatchModal(scope) {
    batchScope = scope;
    var n = scope.selectedCount();
    if (!n) return;
    $('batch-count').textContent = n;
    $('batch-entity').textContent = scope.entity;
    $('batch-clear-entity').textContent = scope.entity;
    var sel = $('batch-tag-select');

    // 需求2：资源组批量设置时，标签范围锁定在所选资源组的结算单元下
    if (scope.hasUnit) {
      // 收集被选中资源组的结算单元（去重）
      var unitSet = Object.create(null);
      GROUPS.forEach(function (g) {
        if (selectedGroups[g.id]) unitSet[g.unit] = true;
      });
      var unitList = Object.keys(unitSet);
      // 需求1：跨结算单元不允许批量设置，提示先选择结算单元
      if (unitList.length !== 1) {
        openConfirm('只能批量设置同一结算单元下资源组的标签，请先选择结算单元。', null, {
          title: '提示',
          okText: '我知道了',
          danger: false,
          hideCancel: true
        });
        return;
      }
      var batchUnit = unitList[0];

      // 需求2：标签选项仅保留该结算单元下的标签
      sel.innerHTML = '<option value="">请选择标签</option>' +
        scope.tags().filter(function (t) { return t.unit === batchUnit; })
          .map(function (t) {
            return '<option value="' + t.id + '">' + escapeHtml(t.name) + '</option>';
          }).join('');

      // 需求2：标签上方展示所选资源组的结算单元
      $('batch-unit-row').hidden = false;
      $('batch-unit-hint-row').hidden = false;
      $('batch-unit-name').textContent = batchUnit;
      $('batch-unit-name').title = batchUnit;
    } else {
      sel.innerHTML = '<option value="">请选择标签</option>' + scope.tags().map(function (t) {
        return '<option value="' + t.id + '">' + escapeHtml(t.name) + '</option>';
      }).join('');
      $('batch-unit-row').hidden = true;
      $('batch-unit-hint-row').hidden = true;
    }

    sel.value = '';
    sel.disabled = false;
    $('batch-clear-tag').checked = false;
    $('batch-error').hidden = true;
    $('batch-mask').hidden = false;
  }
  function closeBatchModal() { $('batch-mask').hidden = true; }

  $('su-batch-tag').addEventListener('click', function () { openBatchModal(SCOPES.unit); });
  $('rg-batch-tag').addEventListener('click', function () { openBatchModal(SCOPES.rg); });
  $('batch-cancel').addEventListener('click', closeBatchModal);
  $('batch-close').addEventListener('click', closeBatchModal);
  $('batch-mask').addEventListener('click', function (e) {
    if (e.target === $('batch-mask')) closeBatchModal();
  });

  // 「清空标签」与「选择标签」互斥
  $('batch-clear-tag').addEventListener('change', function () {
    var sel = $('batch-tag-select');
    sel.disabled = this.checked;
    if (this.checked) sel.value = '';
    $('batch-error').hidden = true;
  });
  $('batch-tag-select').addEventListener('change', function () { $('batch-error').hidden = true; });

  $('batch-confirm').addEventListener('click', function () {
    var scope = batchScope;
    var clear = $('batch-clear-tag').checked;
    var val = $('batch-tag-select').value;
    if (!clear && !val) {
      var err = $('batch-error');
      err.textContent = '请选择标签，或勾选「清空所选' + scope.entity + '的标签」';
      err.hidden = false;
      return;
    }
    var tagId = clear ? null : parseInt(val, 10);
    var n = scope.selectedCount();
    var name = clear ? '' : scope.find(tagId).name;

    // 需求3：确定后先二次确认，确认通过才真正写入
    var msg = clear
      ? '选中 ' + n + ' 个' + scope.entity + '的标签将会被<b>清空</b>，确定修改？'
      : '选中 ' + n + ' 个' + scope.entity + '的标签将会更新成「<b>' + escapeHtml(name) + '</b>」，确定修改？';
    $('batch-mask').hidden = true;   // 暂时收起批量弹框，保留其中已填内容
    openConfirm(msg, function () {
      scope.assign(tagId);
      closeBatchModal();
      scope.clearSelection();
      toast(clear
        ? '已清空 ' + n + ' 个' + scope.entity + '的标签'
        : '已为 ' + n + ' 个' + scope.entity + '设置标签「' + name + '」');
    }, {
      title: '确认修改标签',
      okText: '确定修改',
      danger: false,
      // 取消 / 关闭：退回批量设置弹框，已选内容保留
      onCancel: function () { $('batch-mask').hidden = false; }
    });
  });

  // Esc 统一关闭浮层
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!$('confirm-mask').hidden) { closeConfirm(); return; }
    if (!$('batch-mask').hidden) { closeBatchModal(); return; }
    if (!$('tag-name-mask').hidden) { closeTagNameModal(); return; }
    if (!$('rg-form-mask').hidden) { closeRgForm(); return; }
    if (!$('tag-drawer').hidden) { closeDrawer(); return; }
  });

  /* ---------- 视图 2：资源组管理 ---------- */
  // 结算单元下拉：取资源组里出现过的结算单元，去重后按名称排序
  (function fillUnitOptions() {
    var seen = Object.create(null);
    var names = [];
    GROUPS.forEach(function (g) {
      if (seen[g.unit]) return;
      seen[g.unit] = true;
      names.push(g.unit);
    });
    names.sort();
    $('rg-unit-filter').insertAdjacentHTML('beforeend', names.map(function (n) {
      return '<option value="' + escapeHtml(n) + '">' + escapeHtml(n) + '</option>';
    }).join(''));
  })();

  // 已选中的资源组 id（跨分页保留）
  var selectedGroups = Object.create(null);
  var rgSelectedCount = 0;
  var rgCheckAll = $('rg-check-all');

  var rgList = createList({
    // 标签筛选按 tagId 匹配，选项直接取自 rgTags 实体
    data: GROUPS,
    tbody: 'rg-table-body',
    emptyTip: 'rg-empty-tip',
    searchInput: 'rg-search-input',
    searchBtn: 'rg-search-btn',
    pager: 'rg-pager',
    jumpInput: 'rg-jump-input',
    pageSize: 'rg-page-size',
    totalCount: 'rg-total-count',
    currentPage: 'rg-current-page',
    totalPages: 'rg-total-pages',
    prevPage: 'rg-prev-page',
    nextPage: 'rg-next-page',
    extraSelect: 'rg-unit-filter',
    tagSelect: 'rg-tag-input',
    tagBox: 'rg-tag-dropdown',
    tagClear: 'rg-tag-clear',
    // 标签可增删改，选项每次展开时实时读取
    // 资源组标签带结算单元前缀以区分重名，格式：「结算单元·标签名」
    tagOptions: function () {
      return rgTags.map(function (t) {
        return { id: t.id, name: t.unit ? t.unit + ' · ' + t.name : t.name };
      });
    },
    // 支持资源组 ID 或名称搜索
    match: function (r, kw) {
      return r.name.toLowerCase().indexOf(kw) > -1 || String(r.gid).indexOf(kw) > -1;
    },
    matchExtra: function (r, unit) { return r.unit === unit; },
    matchTag: function (r, tagId) {
      if (tagId === '__none__') return r.tagId == null;
      return String(r.tagId) === String(tagId);
    },
    row: function (r) {
      var name = rgTagName(r.tagId);
      return '<tr' + (selectedGroups[r.id] ? ' class="row-selected"' : '') + '>' +
        '<td class="col-check">' +
        '<label class="chk"><input type="checkbox" class="rg-row-check" data-id="' + r.id + '"' +
        (selectedGroups[r.id] ? ' checked' : '') + ' aria-label="选择 ' + escapeHtml(r.name) + '">' +
        '<span class="chk-box"></span></label>' +
        '</td>' +
        '<td>' + escapeHtml(r.name) + '</td>' +
        '<td>' + r.gid + '</td>' +
        '<td>' + r.count + '</td>' +
        '<td>' + (name ? '<span class="tag-chip">' + escapeHtml(name) + '</span>' : '<span class="tag-none">-</span>') + '</td>' +
        '<td>' + escapeHtml(r.unit) + '</td>' +
        '<td><div class="row-actions">' +
        '<a href="#">管理</a><span class="sep">|</span>' +
        '<a href="#" class="rg-edit" data-id="' + r.id + '">编辑</a><span class="sep">|</span>' +
        '<a href="#">删除</a>' +
        '</div></td>' +
        '</tr>';
    },
    afterRender: function (rows) { syncRgCheckAll(rows); }
  });

  /* ---------- 资源组：勾选与批量操作 ---------- */
  function syncRgCheckAll(rows) {
    var hit = rows.filter(function (r) { return selectedGroups[r.id]; }).length;
    rgCheckAll.checked = rows.length > 0 && hit === rows.length;
    rgCheckAll.indeterminate = hit > 0 && hit < rows.length;
    rgCheckAll.disabled = rows.length === 0;
  }

  function syncRgBatchBar() {
    $('rg-selected-count').textContent = rgSelectedCount;
    $('rg-batch-bar').hidden = rgSelectedCount === 0;
  }

  function setRgSelected(id, on) {
    if (on && !selectedGroups[id]) { selectedGroups[id] = true; rgSelectedCount++; }
    else if (!on && selectedGroups[id]) { delete selectedGroups[id]; rgSelectedCount--; }
  }

  function clearRgSelection() {
    selectedGroups = Object.create(null);
    rgSelectedCount = 0;
    syncRgBatchBar();
    rgList.render();
  }

  $('rg-table-body').addEventListener('change', function (e) {
    var box = e.target.closest('.rg-row-check');
    if (!box) return;
    setRgSelected(parseInt(box.dataset.id, 10), box.checked);
    box.closest('tr').classList.toggle('row-selected', box.checked);
    syncRgCheckAll(rgList.pageRows());
    syncRgBatchBar();
  });

  rgCheckAll.addEventListener('change', function () {
    var on = rgCheckAll.checked;
    // 需求1：全选只能在锁定单一结算单元时进行，否则提示先选择结算单元
    if (on && !$('rg-unit-filter').value) {
      rgCheckAll.checked = false;
      openConfirm('只能批量设置同一结算单元下资源组的标签，请先选择结算单元。', null, {
        title: '提示',
        okText: '我知道了',
        danger: false,
        hideCancel: true
      });
      return;
    }
    rgList.pageRows().forEach(function (r) { setRgSelected(r.id, on); });
    syncRgBatchBar();
    rgList.render();
  });

  $('rg-clear-select').addEventListener('click', clearRgSelection);

  /* ---------- 资源组：创建 / 编辑 ---------- */
  // 结算单元下拉选项：取结算单元数据去重后排序
  function fillRgFormUnitOptions(selectedUnit) {
    var names = [];
    UNITS.forEach(function (u) {
      if (names.indexOf(u.name) < 0) names.push(u.name);
    });
    names.sort();
    $('rg-form-unit').innerHTML = '<option value="">请选择结算单元</option>' +
      names.map(function (n) {
        return '<option value="' + escapeHtml(n) + '">' + escapeHtml(n) + '</option>';
      }).join('');
    $('rg-form-unit').value = selectedUnit || '';
  }
  fillRgFormUnitOptions(null);

  // 根据所选结算单元，过滤出该结算单元下的标签选项
  // unit 为空时标签下拉不可用（需先选择结算单元）
  function fillRgFormTagOptions(unit, selectedTagId) {
    var list = unit ? rgTagsOfUnit(unit) : [];
    $('rg-form-tag').innerHTML = '<option value="">请选择标签（非必填）</option>' +
      list.map(function (t) {
        return '<option value="' + t.id + '">' + escapeHtml(t.name) + '</option>';
      }).join('');
    $('rg-form-tag').disabled = !unit;
    var value = '';
    if (unit && selectedTagId != null) {
      // 仅当原标签仍归属在所选结算单元下时保留，否则清空
      var exists = list.some(function (t) { return String(t.id) === String(selectedTagId); });
      value = exists ? String(selectedTagId) : '';
    }
    $('rg-form-tag').value = value;
  }

  var rgEditingId = null; // 正在编辑的资源组 id，null 表示新建
  var rgFormNameError = $('rg-form-name-error');
  var rgFormUnitError = $('rg-form-unit-error');

  function showRgFormNameError(msg) {
    rgFormNameError.textContent = msg;
    rgFormNameError.hidden = !msg;
  }
  function showRgFormUnitError(msg) {
    rgFormUnitError.textContent = msg;
    rgFormUnitError.hidden = !msg;
  }

  function openRgForm(id) {
    rgEditingId = id;
    showRgFormNameError('');
    showRgFormUnitError('');
    $('rg-form-title').textContent = id ? '编辑资源组' : '创建资源组';
    var row = id ? findGroupById(id) : null;

    $('rg-form-name').value = row ? row.name : '';
    fillRgFormUnitOptions(row ? row.unit : null);
    fillRgFormTagOptions(row ? row.unit : null, row ? row.tagId : null);
    $('rg-form-mask').hidden = false;
  }

  // 选择结算单元后：标签联动过滤，并清空已选标签
  $('rg-form-unit').addEventListener('change', function () {
    showRgFormUnitError('');
    fillRgFormTagOptions(this.value, null);
  });

  function closeRgForm() {
    $('rg-form-mask').hidden = true;
    rgEditingId = null;
  }

  function findGroupById(id) {
    for (var i = 0; i < GROUPS.length; i++) {
      if (GROUPS[i].id === id) return GROUPS[i];
    }
    return null;
  }

  $('rg-create').addEventListener('click', function () { openRgForm(null); });
  $('rg-form-cancel').addEventListener('click', closeRgForm);
  $('rg-form-close').addEventListener('click', closeRgForm);
  $('rg-form-mask').addEventListener('click', function (e) {
    if (e.target === $('rg-form-mask')) closeRgForm();
  });
  $('rg-form-name').addEventListener('input', function () { showRgFormNameError(''); });

  // 行内「编辑」链接
  $('rg-table-body').addEventListener('click', function (e) {
    var a = e.target.closest('.rg-edit');
    if (!a) return;
    e.preventDefault();
    openRgForm(parseInt(a.dataset.id, 10));
  });

  $('rg-form-confirm').addEventListener('click', function () {
    var name = $('rg-form-name').value.trim();
    var unit = $('rg-form-unit').value;
    var tagVal = $('rg-form-tag').value;

    var nameErr = name ? '' : '请输入资源组名称';
    var unitErr = unit ? '' : '请选择所属结算单元';
    showRgFormNameError(nameErr);
    showRgFormUnitError(unitErr);
    if (nameErr || unitErr) return;

    // 名称去重（编辑时排除自身）
    for (var i = 0; i < GROUPS.length; i++) {
      if (GROUPS[i].name === name && GROUPS[i].id !== rgEditingId) {
        showRgFormNameError('资源组名称已存在');
        return;
      }
    }

    var tagId = tagVal ? parseInt(tagVal, 10) : null;
    // 防御：标签必须归属在所选结算单元下
    if (tagId && (!findRgTag(tagId) || findRgTag(tagId).unit !== unit)) {
      tagId = null;
    }

    if (rgEditingId) {
      var row = findGroupById(rgEditingId);
      row.name = name;
      row.unit = unit;
      row.tagId = tagId;
      closeRgForm();
      rgList.render();
      toast('资源组已更新');
    } else {
      var gid = (function () {
        var min = Infinity;
        GROUPS.forEach(function (g) { if (g.gid < min) min = g.gid; });
        return min - 1;
      })();
      GROUPS.push({
        id: GROUPS.length + 1,
        name: name,
        gid: gid,
        count: 0,
        unit: unit,
        tagId: tagId
      });
      closeRgForm();
      fillUnitOptionsRefresh();
      rgList.render();
      toast('资源组「' + name + '」已创建');
    }
  });

  /* ---------- 结算单元筛选下拉随数据动态重建 ---------- */
  function fillUnitOptionsRefresh() {
    var sel = $('rg-unit-filter');
    var cur = sel.value;
    var seen = Object.create(null);
    var names = [];
    GROUPS.forEach(function (g) {
      if (seen[g.unit]) return;
      seen[g.unit] = true;
      names.push(g.unit);
    });
    names.sort();
    sel.innerHTML = '<option value="">请选择结算单元</option>' +
      names.map(function (n) {
        return '<option value="' + escapeHtml(n) + '">' + escapeHtml(n) + '</option>';
      }).join('');
    var exists = cur === '' || names.indexOf(cur) > -1;
    sel.value = exists ? cur : '';
  }

  /* ==========================================================
     视图切换：侧边菜单 / 头像下拉 / 首页快捷导航
     ========================================================== */
  var PAGE_TITLE = {
    settlementunit: '结算单元',
    resourcegroup: '资源组管理',
    resource: '资源管理',
    permission: '权限管理',
    secret: '密钥管理',
    audit: '操作审计',
    quota: '配额管理'
  };

  /* ---------- 视图：资源管理（测试数据） ---------- */
  function parseResDate(str, endOfDay) {
    var s = String(str || '').trim().replace(/\//g, '-');
    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/);
    if (!m) return NaN;
    var y = +m[1], mo = +m[2] - 1, d = +m[3];
    var hh = m[4] != null ? +m[4] : (endOfDay ? 23 : 0);
    var mm = m[5] != null ? +m[5] : (endOfDay ? 59 : 0);
    var ss = m[6] != null ? +m[6] : (endOfDay ? 59 : 0);
    var dt = new Date(y, mo, d, hh, mm, ss);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return NaN;
    return dt.getTime();
  }

  function initResourceList() {
    var productSel = $('res-product-filter');
    var unitSel = $('res-unit-filter');
    var groupSel = $('res-group-filter');
    var dateStart = $('res-date-start');
    var dateEnd = $('res-date-end');
    if (!productSel || !unitSel || !groupSel) return;

    var range = { from: NaN, to: NaN };

    // 产品选项取自资源数据中出现过的产品
    var products = [];
    RESOURCES.forEach(function (r) {
      if (products.indexOf(r.product) < 0) products.push(r.product);
    });
    products.forEach(function (name) {
      var opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      productSel.appendChild(opt);
    });

    // 结算单元选项取自资源数据中出现过的结算单元
    var units = [];
    RESOURCES.forEach(function (r) {
      if (units.indexOf(r.unit) < 0) units.push(r.unit);
    });
    units.forEach(function (name) {
      var opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      unitSel.appendChild(opt);
    });

    // 资源组选项：选定结算单元后只列出该单元下的资源组
    function fillGroupOptions() {
      var unit = unitSel.value;
      var seen = Object.create(null);
      var html = '<option value="">全部资源组</option>';
      RESOURCES.forEach(function (r) {
        if (unit && r.unit !== unit) return;
        if (seen[r.groupId]) return;
        seen[r.groupId] = true;
        html += '<option value="' + r.groupId + '">' + escapeHtml(r.group) + '</option>';
      });
      groupSel.innerHTML = html;
      if (groupSel.value && !seen[groupSel.value]) groupSel.value = '';
      groupSel.classList.toggle('placeholder', groupSel.value === '');
    }
    fillGroupOptions();

    function syncSelect(sel) {
      sel.classList.toggle('placeholder', sel.value === '');
    }

    var list = createList({
      data: RESOURCES,
      tbody: 'res-table-body',
      emptyTip: 'res-empty-tip',
      searchInput: 'res-search-input',
      liveSearch: true,
      pager: 'res-pager',
      jumpInput: 'res-jump-input',
      pageSize: 'res-page-size',
      totalCount: 'res-total-count',
      currentPage: 'res-current-page',
      totalPages: 'res-total-pages',
      prevPage: 'res-prev-page',
      nextPage: 'res-next-page',
      // 支持按资源名称或资源 ID 搜索
      match: function (r, kw) {
        return r.name.toLowerCase().indexOf(kw) > -1 || r.rid.toLowerCase().indexOf(kw) > -1;
      },
      filter: function (r) {
        if (productSel.value && r.product !== productSel.value) return false;
        if (unitSel.value && r.unit !== unitSel.value) return false;
        if (groupSel.value && String(r.groupId) !== groupSel.value) return false;
        if (!isNaN(range.from) && r.createdAt < range.from) return false;
        if (!isNaN(range.to) && r.createdAt > range.to) return false;
        return true;
      },
      row: function (r) {
        return '<tr>' +
          '<td class="res-name-cell">' +
          '<div class="res-name" title="' + escapeHtml(r.name) + '">' + escapeHtml(r.name) + '</div>' +
          '<div class="res-id">' + escapeHtml(r.rid) + '</div>' +
          '</td>' +
          '<td title="' + escapeHtml(r.product) + '">' + escapeHtml(r.product) + '</td>' +
          '<td title="' + escapeHtml(r.unit) + '">' + escapeHtml(r.unit) + '</td>' +
          '<td title="' + escapeHtml(r.group) + '">' + escapeHtml(r.group) + '</td>' +
          '<td title="' + escapeHtml(r.region) + '">' + escapeHtml(r.region) + '</td>' +
          '<td>' + escapeHtml(r.cat) + '</td>' +
          '<td class="res-time">' + escapeHtml(r.createTime) + '</td>' +
          '<td><div class="row-actions"><a href="javascript:void(0)">查看详情</a></div></td>' +
          '</tr>';
      }
    });

    productSel.addEventListener('change', function () {
      syncSelect(productSel);
      list.setPage(1);
    });
    unitSel.addEventListener('change', function () {
      syncSelect(unitSel);
      fillGroupOptions();
      list.setPage(1);
    });
    groupSel.addEventListener('change', function () {
      syncSelect(groupSel);
      list.setPage(1);
    });

    function applyDate() {
      range.from = parseResDate(dateStart.value, false);
      range.to = parseResDate(dateEnd.value, true);
      list.setPage(1);
    }
    [dateStart, dateEnd].forEach(function (input) {
      input.addEventListener('change', applyDate);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') applyDate();
      });
    });
  }

  // 按需准备视图：资源管理来自模板，其余未接入页面给出占位
  function ensureView(key) {
    if (!key || $('view-' + key)) return;
    var body = document.querySelector('#main-container .content-body');
    if (!body) return;

    if (key === 'resource') {
      var tpl = $('tpl-view-resource');
      if (tpl && tpl.content) {
        var node = tpl.content.firstElementChild;
        if (node) {
          body.appendChild(node.cloneNode(true));
          initResourceList();
        }
      }
      return;
    }

    var title = PAGE_TITLE[key];
    if (!title) return;
    var view = document.createElement('div');
    view.className = 'card view';
    view.id = 'view-' + key;
    view.hidden = true;
    var tipEl = document.createElement('div');
    tipEl.className = 'empty-tip';
    tipEl.textContent = '「' + title + '」页面暂未接入原型';
    view.appendChild(tipEl);
    body.appendChild(view);
  }

  function showView(key, label) {
    ensureView(key);
    var targetId = 'view-' + (key || '');
    document.querySelectorAll('#main-container .view').forEach(function (v) {
      v.hidden = v.id !== targetId;
    });
    var titleEl = document.querySelector('#main-container .page-title');
    if (titleEl) titleEl.textContent = PAGE_TITLE[key] || label || '';
    // 资源组管理页右上角带「帮助文档」入口
    $('help-doc').hidden = key !== 'resourcegroup';
  }

  document.querySelectorAll('#main-container .menu-link[data-page]').forEach(function (item) {
    item.addEventListener('click', function () {
      document.querySelectorAll('#main-container .menu-link[data-page]').forEach(function (n) { n.classList.remove('active'); });
      item.classList.add('active');
      showView(item.dataset.page, item.querySelector('span').textContent);
    });
  });

  // 头像下拉与首页快捷导航统一走这里：复用侧边菜单的点击逻辑，
  // 让各覆盖页（个人 / 组织 / 工单 / ECS / 智能体工作台 / 总览）按自己的监听收起
  function navigateAccessPage(key) {
    if (!key) return;
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    var link = document.querySelector('#main-container .menu-link[data-page="' + key + '"]');
    if (link) link.click();
  }

  document.querySelectorAll('a[data-nav]').forEach(function (entry) {
    entry.addEventListener('click', function (e) {
      e.preventDefault();
      navigateAccessPage(entry.getAttribute('data-nav'));
    });
  });

  document.querySelectorAll('a[data-nav-page="org"]').forEach(function (entry) {
    entry.addEventListener('click', function (e) {
      e.preventDefault();
      var orgEntry = $('ud-org');
      if (orgEntry) orgEntry.click();
    });
  });

  /* ==========================================================
     切换资源组弹框
     层级：企业 → 结算单元 → 资源组文件夹 → 资源组 → 子项目
     ========================================================== */
  function initRgSwitchModal() {
    var entry    = $('rg-switch-entry');
    var btn      = $('rg-switch-btn');
    var overlay  = $('rg-modal-overlay');
    var closeBtn = $('rg-modal-close');
    var searchInput = $('rg-modal-search');
    var recentList  = $('rg-recent-list');
    var modalBody   = $('rg-modal-body');
    var tipName     = $('rg-hover-tip-name');
    var tipEntName  = $('rg-tip-enterprise-name');
    var tipUnitName = $('rg-tip-unit-name');
    var corpNameEl  = $('rg-corp-name');
    var entryCorpEl = $('rg-entry-corp');
    var entryBadge  = $('rg-entry-badge');

    if (!btn || !overlay) return;

    /* ---- 数据模型 ---- */
    // 树形结构：企业 → 结算单元 → 资源组文件夹（可选）→ 资源组 → 子项目
    var TREE = [
      {
        type: 'enterprise', id: 'e1', name: '360集团',
        children: [
          {
            type: 'unit', id: 'u1', name: '上海淇毓信息-360数科-360借条',
            children: [
              {
                type: 'group', id: 'g1', name: '360借条-资源包',
                children: [
                  { type: 'subproject', id: 'sp1', name: '360借条-资源包-生产' },
                  { type: 'subproject', id: 'sp2', name: '360借条-资源包-测试' }
                ]
              },
              { type: 'group', id: 'g2', name: '360贷款', children: [] },
              { type: 'group', id: 'g3', name: '360贷款-生产', children: [] },
              { type: 'group', id: 'g4', name: '360贷款测试环境', children: [] },
              { type: 'group', id: 'g5', name: '360贷款基础服务', children: [] },
              { type: 'group', id: 'g6', name: '360贷款实时进件', children: [] },
              { type: 'group', id: 'g7', name: '360借条', children: [] },
              { type: 'group', id: 'g8', name: '360借条-CDN', children: [] }
            ]
          },
          {
            type: 'unit', id: 'u2', name: '360数科-通用服务',
            children: [
              {
                type: 'folder', id: 'f1', name: '通用基础设施',
                children: [
                  {
                    type: 'group', id: 'g9', name: '对外项目应用',
                    children: [
                      { type: 'subproject', id: 'sp3', name: '对外项目应用-生产' },
                      { type: 'subproject', id: 'sp4', name: '对外项目应用-预发' }
                    ]
                  },
                  {
                    type: 'group', id: 'g10', name: '大模型算法组',
                    children: [
                      { type: 'subproject', id: 'sp5', name: '大模型算法组-训练' },
                      { type: 'subproject', id: 'sp6', name: '大模型算法组-推理' }
                    ]
                  }
                ]
              },
              { type: 'group', id: 'g11', name: '邮件网关智能体', children: [] },
              { type: 'group', id: 'g12', name: 'Agent平台', children: [] },
              { type: 'group', id: 'g13', name: '业务平台部-Agent', children: [] },
              { type: 'group', id: 'g14', name: '数字安全集团-销售...', children: [] }
            ]
          }
        ]
      }
    ];

    // 最近浏览（初始与默认选中保持一致）
    var recentIds = ['g1', 'g9', 'g10', 'g11', 'g12'];
    var activeId  = 'g1';   // 当前选中资源组 id

    /* ---- 辅助：按 id 查找节点 ---- */
    function findNode(nodes, id) {
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n.id === id) return n;
        if (n.children && n.children.length) {
          var found = findNode(n.children, id);
          if (found) return found;
        }
      }
      return null;
    }

    /* ---- 辅助：收集所有资源组（type === 'group'）---- */
    function collectGroups(nodes, result) {
      result = result || [];
      nodes.forEach(function (n) {
        if (n.type === 'group') result.push(n);
        if (n.children && n.children.length) collectGroups(n.children, result);
      });
      return result;
    }

    /* ---- 辅助：查找从根到目标节点的路径（含目标自身）---- */
    function findPath(nodes, id, trail) {
      trail = trail || [];
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        var next = trail.concat([n]);
        if (n.id === id) return next;
        if (n.children && n.children.length) {
          var found = findPath(n.children, id, next);
          if (found) return found;
        }
      }
      return null;
    }

    /* ---- 辅助：从路径中取指定层级节点 ---- */
    function pickByType(path, type) {
      if (!path) return null;
      for (var i = 0; i < path.length; i++) {
        if (path[i].type === type) return path[i];
      }
      return null;
    }

    /* ---- 更新导航栏入口 + hover 层级面板 ---- */
    function syncEntryLabel() {
      var path = findPath(TREE, activeId);
      var node = path ? path[path.length - 1] : null;
      var ent  = pickByType(path, 'enterprise');
      var unit = pickByType(path, 'unit');
      var folder = pickByType(path, 'folder');
      var group = pickByType(path, 'group');
      var sub  = pickByType(path, 'subproject');
      var name = node ? node.name : '';
      // 树形连接线，供各层级复用
      var TIP_LINE = '<svg class="rg-hover-tip__tree-line" viewBox="0 0 10 20" fill="none" width="10" height="20"><path d="M5 0 v12 q0 6 6 6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>';

      // 导航入口：显示「组 + 当前资源组名」
      if (entryCorpEl) entryCorpEl.textContent = name;
      if (entryBadge)  entryBadge.textContent  = '组';

      // hover 面板：需要根据是否在文件夹下动态调整
      var tipEl = $('rg-hover-tip');
      if (!tipEl) return;
      
      // 清空重建
      var html = '';
      
      // 企业行
      html += '<div class="rg-hover-tip__row rg-hover-tip__row--enterprise">' +
        '<span class="rg-hover-tip__badge rg-hover-tip__badge--enterprise">企</span>' +
        '<span class="rg-hover-tip__row-name">' + escapeHtml(ent ? ent.name : '') + '</span>' +
        '<span class="rg-hover-tip__sub-label">（企业管理权限）</span>' +
        '</div>';
      
      // 结算单元行
      html += '<div class="rg-hover-tip__row rg-hover-tip__row--unit">' +
        '<span class="rg-hover-tip__indent rg-hover-tip__indent--1">' +
        '<svg class="rg-hover-tip__tree-line" viewBox="0 0 10 20" fill="none" width="10" height="20"><path d="M5 0 v12 q0 6 6 6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>' +
        '</span>' +
        '<span class="rg-hover-tip__badge rg-hover-tip__badge--unit">结</span>' +
        '<span class="rg-hover-tip__row-name">' + escapeHtml(unit ? unit.name : '') + '</span>' +
        '</div>';
      
      // 如果在文件夹下，显示文件夹行
      if (folder) {
        html += '<div class="rg-hover-tip__row rg-hover-tip__row--folder">' +
          '<span class="rg-hover-tip__indent rg-hover-tip__indent--2">' +
          '<svg class="rg-hover-tip__tree-line" viewBox="0 0 10 20" fill="none" width="10" height="20"><path d="M5 0 v12 q0 6 6 6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>' +
          '</span>' +
          '<span class="rg-hover-tip__badge rg-hover-tip__badge--folder">夹</span>' +
          '<span class="rg-hover-tip__row-name">' + escapeHtml(folder.name) + '</span>' +
          '</div>';
      }
      
      // 资源组行：在文件夹下时再缩进一层
      var groupLv = folder ? 3 : 2;
      html += '<div class="rg-hover-tip__row rg-hover-tip__row--group">' +
        '<span class="rg-hover-tip__indent rg-hover-tip__indent--' + groupLv + '">' + TIP_LINE + '</span>' +
        '<span class="rg-hover-tip__badge rg-hover-tip__badge--group">组</span>' +
        '<span class="rg-hover-tip__row-name">' + escapeHtml(group ? group.name : name) + '</span>' +
        '<a class="rg-hover-tip__mgr" href="#" tabindex="-1">去管理</a>' +
        '</div>';

      // 子项目行：选中的是子项目时，在资源组下再缩进一层展示
      if (sub) {
        html += '<div class="rg-hover-tip__row rg-hover-tip__row--subproject">' +
          '<span class="rg-hover-tip__indent rg-hover-tip__indent--' + (groupLv + 1) + '">' + TIP_LINE + '</span>' +
          '<span class="rg-hover-tip__badge rg-hover-tip__badge--subproject">子</span>' +
          '<span class="rg-hover-tip__row-name">' + escapeHtml(sub.name) + '</span>' +
          '</div>';
      }

      tipEl.innerHTML = html;
    }
    syncEntryLabel();

    /* ---- 渲染最近浏览 ---- */
    function renderRecent(keyword) {
      recentList.innerHTML = '';
      recentIds.forEach(function (id) {
        var node = findNode(TREE, id);
        if (!node) return;
        if (keyword && node.name.indexOf(keyword) === -1) return;
        var el = document.createElement('span');
        el.className = 'rg-recent__item' + (id === activeId ? ' is-active' : '');
        el.textContent = node.name;
        el.setAttribute('data-id', id);
        el.addEventListener('click', function () { selectGroup(id); });
        recentList.appendChild(el);
      });
    }

    /* ---- 渲染树形列表 ---- */
    function renderTree(keyword) {
      modalBody.innerHTML = '';
      var kw = (keyword || '').trim().toLowerCase();
      var hasResult = false;

      TREE.forEach(function (ent) {
        // 企业标题
        var entEl = document.createElement('div');
        entEl.className = 'rg-tree-enterprise';
        entEl.textContent = ent.name;
        modalBody.appendChild(entEl);

        ent.children.forEach(function (unit) {
          // 结算单元
          var unitEl = document.createElement('div');
          unitEl.className = 'rg-tree-unit';
          unitEl.textContent = unit.name;

          // 搜索时，如果该结算单元下没有匹配项则跳过
          var unitGroups = collectGroups(unit.children);
          var matched = kw ? unitGroups.filter(function (g) { return g.name.toLowerCase().indexOf(kw) > -1; }) : unitGroups;
          if (kw && matched.length === 0) return;

          modalBody.appendChild(unitEl);
          hasResult = true;

          // 渲染子节点
          renderChildren(unit.children, kw, modalBody);
        });
      });

      if (!hasResult) {
        var empty = document.createElement('div');
        empty.className = 'rg-no-result';
        empty.textContent = '没有找到匹配的资源组';
        modalBody.appendChild(empty);
      }
    }

    function renderChildren(nodes, kw, container) {
      nodes.forEach(function (node) {
        if (node.type === 'folder') {
          var matched = collectGroups(node.children).filter(function (g) {
            return !kw || g.name.toLowerCase().indexOf(kw) > -1;
          });
          if (kw && matched.length === 0) return;

          var folderEl = document.createElement('div');
          folderEl.className = 'rg-tree-folder is-open';
          folderEl.innerHTML =
            '<svg class="rg-tree-folder__icon" viewBox="0 0 16 16" fill="none" width="14" height="14"><path d="M2 5a2 2 0 012-2h2.5l1.5 2H12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2V5z" stroke="currentColor" stroke-width="1.2"/></svg>' +
            '<span class="rg-tree-folder__name">' + escapeHtml(node.name) + '</span>' +
            '<svg class="rg-tree-folder__arrow" viewBox="0 0 12 12" fill="none" width="10" height="10"><path d="M2 4.5L6 8.5L10 4.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
          container.appendChild(folderEl);

          var folderContent = document.createElement('div');
          folderContent.className = 'rg-tree-folder-content';
          container.appendChild(folderContent);

          folderEl.addEventListener('click', function () {
            var isOpen = folderEl.classList.toggle('is-open');
            folderContent.hidden = !isOpen;
          });

          renderChildren(node.children, kw, folderContent);

        } else if (node.type === 'group') {
          if (kw && node.name.toLowerCase().indexOf(kw) === -1) return;

          var isActive = node.id === activeId;
          var groupEl = document.createElement('div');
          groupEl.className = 'rg-tree-group' + (isActive ? ' is-active' : '');
          groupEl.innerHTML =
            '<span class="rg-tree-group__badge">组</span>' +
            '<span class="rg-tree-group__name">' + escapeHtml(node.name) + '</span>' +
            '<a class="rg-tree-group__mgr" href="#" tabindex="-1">资源组管理</a>' +
            (isActive ? '<svg class="rg-tree-group__check" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" fill="var(--primary-color)"/><path d="M5 8.5l2 2 4-4.5" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '');
          groupEl.setAttribute('data-id', node.id);

          groupEl.addEventListener('click', function (e) {
            if (e.target.classList.contains('rg-tree-group__mgr')) return;
            selectGroup(node.id);
          });

          container.appendChild(groupEl);

          // 子项目：一行放两个，用 wrapper 包裹
          if (node.children && node.children.length && !kw) {
            var spWrapper = document.createElement('div');
            spWrapper.className = 'rg-tree-subproject-row';
            node.children.forEach(function (sp) {
              var spEl = document.createElement('div');
              spEl.className = 'rg-tree-subproject' + (sp.id === activeId ? ' is-active' : '');
              spEl.innerHTML =
                '<span class="rg-tree-subproject__dot"></span>' +
                '<span class="rg-tree-subproject__name">' + escapeHtml(sp.name) + '</span>';
              spEl.setAttribute('data-id', sp.id);
              spEl.addEventListener('click', function () { selectGroup(sp.id); });
              spWrapper.appendChild(spEl);
            });
            container.appendChild(spWrapper);
          }
        }
      });
    }

    /* ---- 选中资源组 ---- */
    function selectGroup(id) {
      activeId = id;
      // 更新最近浏览（保持不超过 8 条，当前选中移到最前）
      var idx = recentIds.indexOf(id);
      if (idx > -1) recentIds.splice(idx, 1);
      recentIds.unshift(id);
      if (recentIds.length > 8) recentIds.length = 8;

      syncEntryLabel();
      closeModal();
    }

    /* ---- 打开 / 关闭弹框 ---- */
    function openModal() {
      overlay.hidden = false;
      btn.classList.add('is-open');
      if (entry) entry.classList.add('modal-open');
      btn.setAttribute('aria-expanded', 'true');
      renderRecent('');
      renderTree('');
      if (searchInput) { searchInput.value = ''; searchInput.focus(); }
    }

    function closeModal() {
      overlay.hidden = true;
      btn.classList.remove('is-open');
      if (entry) entry.classList.remove('modal-open');
      btn.setAttribute('aria-expanded', 'false');
      renderRecent('');
      renderTree('');
    }

    /* ---- 事件绑定 ---- */
    btn.addEventListener('click', function () {
      if (overlay.hidden) { openModal(); } else { closeModal(); }
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', closeModal);
    }

    // 点击遮罩层关闭
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });

    // ESC 关闭
    document.addEventListener('keydown', function (e) {
      if (!overlay.hidden && (e.key === 'Escape' || e.keyCode === 27)) closeModal();
    });

    // 搜索过滤
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var kw = searchInput.value.trim();
        renderRecent(kw);
        renderTree(kw);
      });
    }

    // 企业选择器（预留多企业扩展）
    var corpSelect = $('rg-corp-select');
    var corpDropdown = $('rg-corp-dropdown');
    if (corpSelect && corpDropdown) {
      corpSelect.addEventListener('click', function (e) {
        e.stopPropagation();
        var isOpen = corpDropdown.hidden;
        corpDropdown.hidden = !isOpen;
        corpSelect.classList.toggle('is-open', isOpen);
      });
      document.addEventListener('click', function () {
        corpDropdown.hidden = true;
        corpSelect.classList.remove('is-open');
      });
      corpDropdown.querySelectorAll('.rg-corp-option').forEach(function (opt) {
        opt.addEventListener('click', function (e) {
          e.stopPropagation();
          var name = opt.textContent.replace(/\s+/g, ' ').trim().replace(' ✓', '').replace(/[\u2713]/, '').trim();
          if (corpNameEl)  corpNameEl.textContent  = opt.querySelector('.rg-corp-badge') ? opt.textContent.replace(opt.querySelector('.rg-corp-badge').textContent, '').trim() : name;
          corpDropdown.hidden = true;
          corpSelect.classList.remove('is-open');
        });
      });
    }

    // 初始渲染
    renderRecent('');
    renderTree('');
  }

  initRgSwitchModal();

  /* ==========================================================
     顶栏消息 hover 下拉框：Tab 切换（全部 / 待办 / 通知）
     ========================================================== */
  // 待办数据（下拉框与消息通知页共用）
  // 完成状态只有两种：未完成 / 已完成；已同意 / 已驳回 属于「处理结果」，处理后状态均为已完成
  var TODO_STATUS = {
    pending: { text: '未完成', cls: 'is-pending' },
    done: { text: '已完成', cls: 'is-done' }
  };
  var TODO_RESULT = {
    approved: { text: '已同意', cls: 'is-approved' },
    rejected: { text: '已驳回', cls: 'is-rejected' }
  };
  var TODO_DATA = [
    { title: '订单结算审批', status: 'pending', user: 'yanglonghui', time: '2026-10-28 10:45:38' },
    // url：业务方填写的跳转地址，有值时卡片按钮为「查看 / 去处理」
    { title: '订单结算审批', status: 'pending', user: 'zhanghaojun', time: '2026-10-28 10:42:14',
      url: 'https://billing.example.com/settlement/approve?orderId=SO20261028104214&from=msg' },
    { title: '结算单元关联申请', status: 'done', result: 'approved', user: 'zhanghaojun', time: '2026-10-28 10:35:14' },
    { title: '结算单元关联申请', status: 'done', result: 'rejected', user: 'yanglonghui', time: '2026-10-28 10:24:41' },
    { title: '订单结算审批', status: 'done', result: 'approved', user: 'liuxiaowen', time: '2026-10-28 09:42:25' },
    { title: '订单结算审批', status: 'done', result: 'approved', user: 'tianxinlong', time: '2026-10-23 20:27:53' },
    { title: '结算单元关联申请', status: 'done', result: 'approved', user: 'liuxiaowen', time: '2026-10-23 14:52:07' },
    { title: '订单结算审批', status: 'done', result: 'rejected', user: 'yangcailiang', time: '2026-10-23 14:22:40' },
    { title: '结算单元关联申请', status: 'done', result: 'approved', user: 'yangcailiang', time: '2026-10-23 14:14:32' },
    { title: '订单结算审批', status: 'done', result: 'approved', user: 'zhouna1', time: '2026-10-23 14:13:09' },
    { title: '结算单元关联申请', status: 'done', result: 'approved', user: 'zhouna1', time: '2026-10-22 17:36:21' },
    { title: '订单结算审批', status: 'done', result: 'approved', user: 'tianxinlong', time: '2026-10-22 11:08:56' }
  ];
  // 处理结果标签（未完成时为空）
  function todoResultHtml(t, prefix) {
    var r = t.status === 'done' && TODO_RESULT[t.result];
    return r ? '<span class="' + prefix + '-result ' + r.cls + '">' + r.text + '</span>' : '';
  }
  function todoTitle(t) { return t.title + '(' + TODO_STATUS[t.status].text + ')'; }

  // 待办操作按钮（下拉卡片 / 消息通知页列表 / 详情抽屉 共用，保证展示一致）
  var MD_ICON = {
    view: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M5 9.5l2-2 1.5 1.5L11 6.5"/></svg>',
    ok: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="8" cy="8" r="6"/><path d="M5.3 8.2l1.8 1.8 3.6-3.7"/></svg>',
    no: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2.5" y="2.5" width="11" height="11" rx="2"/><path d="M5.5 6.5h5M5.5 9.5h3"/></svg>'
  };
  // 已完成：处理结果（已同意 / 已驳回）以禁用按钮形式展示
  function todoResultAct(t) {
    return t.handled || (t.status === 'done' ? (t.result === 'rejected' ? 'no' : 'ok') : '');
  }
  function todoActionsHtml(t, opts) {
    var resultAct = todoResultAct(t);
    var handled = resultAct === 'ok' || resultAct === 'no';
    // 已完成时只保留对应结果按钮（已同意 / 已驳回），另一按钮不展示
    var okBtn = resultAct === 'ok'
      ? '<button type="button" class="md-btn is-handled" data-act="ok" disabled>' + MD_ICON.ok + '已同意</button>'
      : handled ? '' : '<button type="button" class="md-btn" data-act="ok">' + MD_ICON.ok + '同意</button>';
    var noBtn = resultAct === 'no'
      ? '<button type="button" class="md-btn is-handled is-rejected" data-act="no" disabled>' + MD_ICON.no + '已驳回</button>'
      : handled ? '' : '<button type="button" class="md-btn" data-act="no">' + MD_ICON.no + '驳回</button>';
    var viewBtn = opts && opts.noView ? '' : '<button type="button" class="md-btn" data-act="view">' + MD_ICON.view + '查看</button>';
    return viewBtn +
      (t.url && !handled
        ? '<button type="button" class="md-btn" data-act="go">' + MD_ICON.ok + '去处理</button>'
        : okBtn + noBtn);
  }
  // 各处渲染的刷新钩子，由对应 init 函数注册
  var todoApi = {
    refreshers: [],
    refresh: function () { this.refreshers.forEach(function (fn) { fn(); }); },
    openGo: function () {},
    openDetail: function () {}
  };
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtTime(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' +
      pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }
  // 统一处理待办按钮动作：同意 / 驳回 / 去处理 / 查看
  function todoAct(t, act) {
    if (act === 'ok' || act === 'no') {
      if (t.status === 'done') return;
      // 同意 / 驳回 后，完成状态统一变为「已完成」，处理结果记录为 已同意 / 已驳回
      t.handled = act;
      t.status = 'done';
      t.result = act === 'ok' ? 'approved' : 'rejected';
      t.doneTime = fmtTime(new Date());
      todoApi.refresh();
    } else if (act === 'go') {
      todoApi.openGo(t.url);
    } else if (act === 'view') {
      todoApi.openDetail(t);
    }
  }

  // 通知数据：取下拉框中的静态通知，并补足至 65 条用于列表分页演示
  var NOTICE_DATA = [];

  /* ==========================================================
     顶栏 hover 下拉框：待办（待办列表）/ 消息（仅通知）
     ========================================================== */
  function initMsgDropdown() {
    var list = $('md-list');
    var todoList = $('md-todo-list');
    var todoEmpty = $('md-todo-empty');
    if (!list || !todoList || !todoEmpty) return;

    // 收集静态通知
    list.querySelectorAll('.md-item[data-type="notice"]').forEach(function (li) {
      var title = li.querySelector('.md-title').textContent.trim();
      var time = li.querySelector('.md-time').textContent.trim().replace(/\./g, '-');
      NOTICE_DATA.push({ title: title, time: time });
    });
    var base = NOTICE_DATA.slice();
    var d = new Date('2026-10-09T18:20:00');
    for (var i = 0; NOTICE_DATA.length < 65 && base.length; i++) {
      d = new Date(d.getTime() - (26 + (i * 7) % 40) * 3600 * 1000 - (i * 137) % 3600 * 1000);
      var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
      NOTICE_DATA.push({
        title: base[i % base.length].title,
        time: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
          pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
      });
    }

    // 待办条目插入「待办」下拉列表，按时间倒序
    function todoDesc(t) {
      var who = t.title.indexOf('关联') > -1 ? '申请人：' : '提交人：';
      // 处理结果已通过「已同意 / 已驳回」按钮展示，描述中不再重复展示
      return '<span>' + who + escapeHtml(t.user) + '</span>';
    }
    function shortTime(s) { return s.slice(5, 16); }
    function renderTodoItem(li, t) {
      var st = TODO_STATUS[t.status];
      var pending = t.status === 'pending';
      var handled = !!todoResultAct(t);
      var showActions = true;
      li.className = 'md-item md-item--todo' + (pending ? ' is-pending' : '');
      li.innerHTML =
        '<i class="md-dot"></i>' +
        '<div class="md-todo-body">' +
          '<div class="md-todo-head">' +
            '<div class="md-todo-title"><span class="md-todo-name">' + escapeHtml(t.title) + '</span>' +
              '<span class="md-status ' + st.cls + '">' + st.text + '</span></div>' +
            (pending ? '<span class="md-todo-flag">待我审批</span>' : handled ? '' : '<span class="md-todo-time">' + shortTime(t.time) + '</span>') +
          '</div>' +
          '<div class="md-todo-row">' +
            '<div class="md-todo-desc">' + todoDesc(t) + '</div>' +
            (showActions ? '<span class="md-todo-time">' + shortTime(t.time) + '</span>' : '<button type="button" class="md-btn" data-act="view">查看详情</button>') +
          '</div>' +
          (showActions
            ? '<div class="md-todo-actions">' + todoActionsHtml(t) + '</div>'
            : '') +
        '</div>';
    }
    // 角标 / Tab 计数：待处理的待办数量
    function updateTodoCount() {
      var n = TODO_DATA.filter(function (t) { return t.status === 'pending'; }).length;
      var badge = $('todo-badge');
      if (badge) {
        badge.textContent = n;
        badge.hidden = n === 0;
      }
      if ($('todo-tab-count')) $('todo-tab-count').textContent = n;
    }
    var todoItems = [];
    TODO_DATA.slice()
      .sort(function (a, b) { return a.time < b.time ? 1 : -1; })
      .forEach(function (t) {
      var li = document.createElement('li');
      li.setAttribute('data-type', 'todo');
      li.setAttribute('data-time', t.time);
      renderTodoItem(li, t);
      todoItems.push({ li: li, t: t });
      li.addEventListener('click', function (e) {
        var btn = e.target.closest('.md-btn');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        if (btn.disabled) return;
        var act = btn.getAttribute('data-act');
        // 跳出下拉的操作（查看详情 / 去处理）先收起下拉框
        if (act === 'go' || act === 'view') suppressDropdown(li);
        todoAct(t, act);
      });
      todoList.insertBefore(li, todoEmpty);
    });
    todoEmpty.hidden = TODO_DATA.length > 0;
    updateTodoCount();
    todoApi.refreshers.push(function () {
      todoItems.forEach(function (it) { renderTodoItem(it.li, it.t); });
      updateTodoCount();
    });

    // 查看更多：打开个人信息 · 消息通知页，定位到对应 Tab
    function bindMore(id, type) {
      var more = $(id);
      if (!more) return;
      more.addEventListener('click', function (e) {
        e.preventDefault();
        msgPage.setType(type);
        if (profileApi.open) profileApi.open('message');
        suppressDropdown(more);
      });
    }
    bindMore('md-todo-more', 'todo');
    bindMore('md-more', 'notice');

    // 点击后收起下拉框，鼠标移出入口后恢复 hover 展开
    function suppressDropdown(el) {
      var entry = el.closest('.msg-entry');
      if (!entry) return;
      entry.classList.add('is-suppressed');
      entry.addEventListener('mouseleave', function off() {
        entry.classList.remove('is-suppressed');
        entry.removeEventListener('mouseleave', off);
      });
    }

    // 「去处理」弹窗：展示业务填写的跳转 URL
    var goMask = $('todo-go-mask');
    function openTodoGo(url) {
      $('todo-go-url').textContent = url;
      $('todo-go-open').href = url;
      goMask.hidden = false;
    }
    todoApi.openGo = openTodoGo;
    function closeTodoGo() { goMask.hidden = true; }
    $('todo-go-close').addEventListener('click', closeTodoGo);
    $('todo-go-cancel').addEventListener('click', closeTodoGo);
    $('todo-go-open').addEventListener('click', closeTodoGo);
    goMask.addEventListener('click', function (e) {
      if (e.target === goMask) closeTodoGo();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !goMask.hidden) closeTodoGo();
    });
  }

  /* ==========================================================
     待办详情抽屉：点击待办标题 / 「查看」按钮，从右侧打开
     ========================================================== */
  function initTodoDetail() {
    var mask = $('todo-detail-mask');
    var drawer = $('todo-detail-drawer');
    if (!mask || !drawer) return;
    var body = $('todo-detail-body');
    var footer = $('todo-detail-footer');
    var current = null;

    function row(label, val) {
      return '<div class="td-row"><span class="td-label">' + label + '</span><span class="td-val">' + val + '</span></div>';
    }

    function render() {
      var t = current;
      if (!t) return;
      var st = TODO_STATUS[t.status];
      var whoLabel = t.title.indexOf('关联') > -1 ? '申请人' : '提交人';
      $('todo-detail-title').textContent = t.title;
      body.innerHTML =
        '<div class="td-section">' +
          '<div class="td-section-hd">基本信息</div>' +
          row('待办标题', escapeHtml(t.title)) +
          row('完成状态', '<span class="pm-status ' + st.cls + '">' + st.text + '</span>') +
          row('处理结果', todoResultHtml(t, 'pm') || '<span class="pm-result-none">-</span>') +
          row(whoLabel, escapeHtml(t.user)) +
          row('提交时间', t.time) +
          (t.doneTime ? row('处理时间', t.doneTime) : '') +
          (t.url ? row('跳转地址', '<span class="td-url">' + escapeHtml(t.url) + '</span>') : '') +
        '</div>';
      footer.innerHTML = todoActionsHtml(t, { noView: true });
      footer.hidden = !footer.innerHTML;
    }

    function open(t) {
      current = t;
      render();
      mask.hidden = false;
      drawer.hidden = false;
    }
    function close() {
      mask.hidden = true;
      drawer.hidden = true;
      current = null;
    }

    footer.addEventListener('click', function (e) {
      var btn = e.target.closest('.md-btn');
      if (!btn || btn.disabled || !current) return;
      todoAct(current, btn.getAttribute('data-act'));
    });
    $('todo-detail-close').addEventListener('click', close);
    mask.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      // 「去处理」弹窗打开时，Esc 先关闭弹窗
      if (e.key === 'Escape' && !drawer.hidden && $('todo-go-mask').hidden) close();
    });

    todoApi.openDetail = open;
    todoApi.refreshers.push(render);
  }

  /* ==========================================================
     个人信息 · 消息通知页：待办 / 通知 列表 + 分页
     ========================================================== */
  var msgPage = { setType: function () {} };
  function initMsgPage() {
    var tabsEl = $('pm-tabs');
    if (!tabsEl) return;
    var thead = $('pm-thead');
    var tbody = $('pm-tbody');
    var statusSel = $('pm-status');
    var filterEl = $('pm-filter');
    var sizeSel = $('pm-size');
    var state = { type: 'todo', status: '', page: 1, size: 10 };

    $('pm-notice-count').textContent = NOTICE_DATA.length;

    function getRows() {
      if (state.type === 'notice') return NOTICE_DATA;
      return TODO_DATA.filter(function (t) { return !state.status || t.status === state.status; });
    }

    function renderHead() {
      thead.innerHTML = state.type === 'todo'
        ? '<tr><th style="width:26%">待办标题</th><th style="width:14%">提交人</th><th style="width:11%">完成状态</th><th style="width:20%">提交时间</th><th style="width:29%">操作</th></tr>'
        : '<tr><th style="width:52%">通知标题</th><th style="width:12%">类型</th><th style="width:22%">发送时间</th><th style="width:14%">操作</th></tr>';
    }

    function render() {
      var rows = getRows();
      var total = rows.length;
      var pages = Math.max(1, Math.ceil(total / state.size));
      if (state.page > pages) state.page = pages;
      var start = (state.page - 1) * state.size;
      var slice = rows.slice(start, start + state.size);
      var cols = state.type === 'todo' ? 5 : 4;

      tbody.innerHTML = slice.length ? slice.map(function (r) {
        if (state.type === 'todo') {
          var st = TODO_STATUS[r.status];
          return '<tr data-idx="' + TODO_DATA.indexOf(r) + '">' +
            '<td><a href="#" class="pm-todo-link" data-act="view">' + escapeHtml(todoTitle(r)) + '</a></td>' +
            '<td>' + escapeHtml(r.user) + '</td>' +
            '<td><span class="pm-status ' + st.cls + '">' + st.text + '</span></td>' +
            '<td>' + r.time + '</td>' +
            '<td><div class="pm-todo-actions">' + todoActionsHtml(r) + '</div></td></tr>';
        }
        return '<tr><td>' + escapeHtml(r.title) + '</td><td><span class="md-tag">通知</span></td>' +
          '<td>' + r.time + '</td><td><span class="row-actions"><a href="#" data-act="view">查看</a></span></td></tr>';
      }).join('') : '<tr><td colspan="' + cols + '" class="pm-empty">暂无数据</td></tr>';

      $('pm-total').textContent = total;
      $('pm-cur').textContent = state.page;
      $('pm-pages').textContent = pages;
      $('pm-prev').disabled = state.page <= 1;
      $('pm-next').disabled = state.page >= pages;
      var html = '';
      for (var p = 1; p <= pages; p++) {
        html += '<button class="page-btn' + (p === state.page ? ' active' : '') + '" type="button" data-page="' + p + '">' + p + '</button>';
      }
      $('pm-pager').innerHTML = html;
    }

    function setType(type) {
      state.type = type;
      state.page = 1;
      tabsEl.querySelectorAll('.pm-tab').forEach(function (t) {
        t.classList.toggle('is-active', t.getAttribute('data-type') === type);
      });
      filterEl.hidden = type !== 'todo';
      renderHead();
      render();
    }

    tabsEl.addEventListener('click', function (e) {
      var tab = e.target.closest('.pm-tab');
      if (tab) setType(tab.getAttribute('data-type'));
    });
    statusSel.addEventListener('change', function () { state.status = statusSel.value; state.page = 1; render(); });
    sizeSel.addEventListener('change', function () { state.size = +sizeSel.value; state.page = 1; render(); });
    $('pm-prev').addEventListener('click', function () { if (state.page > 1) { state.page--; render(); } });
    $('pm-next').addEventListener('click', function () { state.page++; render(); });
    $('pm-pager').addEventListener('click', function (e) {
      var b = e.target.closest('[data-page]');
      if (b) { state.page = +b.getAttribute('data-page'); render(); }
    });
    $('pm-jump').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var n = parseInt(this.value, 10);
      var pages = Math.max(1, Math.ceil(getRows().length / state.size));
      if (n >= 1 && n <= pages) { state.page = n; render(); }
      this.value = '';
    });
    tbody.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) return;
      e.preventDefault();
      var tr = el.closest('tr[data-idx]');
      if (state.type === 'todo' && tr) {
        if (el.disabled) return;
        todoAct(TODO_DATA[+tr.getAttribute('data-idx')], el.getAttribute('data-act'));
      } else if (el.getAttribute('data-act') === 'view') {
        toast('原型演示：查看详情');
      }
    });
    // 待办在下拉 / 抽屉中被处理后，同步刷新列表
    todoApi.refreshers.push(function () { if (state.type === 'todo') render(); });

    msgPage.setType = setType;
    setType('todo');
  }

  initMsgDropdown();
  initMsgPage();
  initTodoDetail();

  /* ==========================================================
     左侧「全部」产品与服务抽屉：从图标栏右侧向右滑出
     ========================================================== */
  function productColumns() {
    // badge: 'hot' | 'new'；fav: 是否已收藏（橙色星标）
    return [
      [
        { title: '智能体', items: [
          { name: 'API市场 APIMKT', badge: 'hot' },
          { name: 'AI沙箱 Sandbox' },
          { name: '智能体运行 AIRUN', badge: 'new' },
          { name: 'MCP市场 MCPMKT', badge: 'new', fav: true },
          { name: '智能体记忆 AMS', fav: true },
          { name: '智能体交互 AIMI', badge: 'new', fav: true }
        ] },
        { title: '数据库', items: [
          { name: '云数据库 MySQL', fav: true },
          { name: '云数据库 PGSQL', badge: 'new', fav: true },
          { name: '分布式数据库 TiDB', fav: true },
          { name: 'KV数据库 ZestKV (Pika)', fav: true },
          { name: '向量数据库 Milvus', fav: true },
          { name: '数据库 ETCD' },
          { name: '文档数据库 MongoDB', fav: true },
          { name: '云检索 CSS', fav: true },
          { name: 'KV数据库 Redis' },
          { name: '配置管理 QCM' },
          { name: '数据迁移 DTS' }
        ] },
        { title: '媒体云', items: [
          { name: '视频会议 VCS', fav: true },
          { name: '视频直播 LIVE', fav: true },
          { name: '视频点播 VOD', fav: true },
          { name: '音视频通话 RTC', fav: true },
          { name: '实时转码 MPS' }
        ] }
      ],
      [
        { title: 'Serverless', items: [
          { name: '函数计算 FC', fav: true },
          { name: 'API市场 APIMKT', badge: 'hot' },
          { name: '分布式数据库 TiDB', fav: true },
          { name: 'KV数据库 ZestKV (Pika)', fav: true },
          { name: '对象存储 OBS' },
          { name: '消息队列 Pulsar', fav: true },
          { name: '消息队列 Kafka', fav: true },
          { name: '事件总线 EB', fav: true },
          { name: '内容分发网络 CDN', fav: true },
          { name: 'P2P 内容分发 PCDN', fav: true },
          { name: '云短信 SMS', fav: true },
          { name: '内容审核 CM' },
          { name: '应用市场 APPMKT', badge: 'new' }
        ] },
        { title: '大数据', items: [
          { name: '云数仓 DLW', fav: true },
          { name: '流计算 DSC' },
          { name: '湖计算 DLC', fav: true },
          { name: '数据集成 DI', badge: 'new', fav: true }
        ] },
        { title: '数智应用', items: [
          { name: '云舟观测 GC', badge: 'hot', fav: true },
          { name: '智企 ZQI', badge: 'hot' }
        ] }
      ],
      [
        { title: '计算', items: [
          { name: '云服务器 ECS', fav: true },
          { name: '容器实例服务 CIS', fav: true },
          { name: '容器镜像服务 CRS', fav: true },
          { name: 'AI沙箱 Sandbox' },
          { name: '专有网络 VPC', fav: true },
          { name: '负载均衡 SLB', fav: true },
          { name: '弹性公网 EIP', fav: true },
          { name: '域名管理 DNS', fav: true },
          { name: '证书管理 SSL' }
        ] },
        { title: '存储', items: [
          { name: '云硬盘 CDS', fav: true },
          { name: '对象存储 OBS' },
          { name: '文件存储 HDFS' },
          { name: '文件系统 PoleFS', fav: true }
        ] },
        { title: 'AI开发', items: [
          { name: '大模型开发 TLM', fav: true },
          { name: 'AI开发 TAI', fav: true },
          { name: 'AI评测 TEP', badge: 'new' },
          { name: 'AI标注 TLP', fav: true }
        ] }
      ]
    ];

  }

  function initAllProductsDrawer() {
    var trigger = document.querySelector('.icon-bar .icon-item.top');
    if (!trigger) return;
    var COLUMNS = productColumns();
    var STAR_SVG = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">' +
      '<path d="M8 1.6l1.95 3.95 4.35.63-3.15 3.07.74 4.33L8 11.53l-3.89 2.05.74-4.33L1.7 6.18l4.35-.63L8 1.6z"/></svg>';

    function esc(s) {
      return String(s).replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
    }

    // 构建 DOM
    var mask = document.createElement('div');
    mask.className = 'apd-mask';
    var drawer = document.createElement('aside');
    drawer.className = 'apd-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', '产品与服务');
    drawer.innerHTML =
      '<div class="apd-header">' +
        '<span class="apd-title">产品与服务</span>' +
        '<div class="apd-search">' +
          '<input type="text" class="apd-search-input" placeholder="名称搜索" aria-label="名称搜索">' +
        '</div>' +
      '</div>' +
      '<div class="apd-body"></div>';
    document.body.appendChild(mask);
    document.body.appendChild(drawer);

    var body = drawer.querySelector('.apd-body');
    var input = drawer.querySelector('.apd-search-input');

    function render(keyword) {
      var kw = (keyword || '').trim().toLowerCase();
      var html = '';
      var total = 0;
      COLUMNS.forEach(function (col, ci) {
        var colHtml = '';
        col.forEach(function (group, gi) {
          var itemsHtml = '';
          group.items.forEach(function (it, ii) {
            if (kw && it.name.toLowerCase().indexOf(kw) === -1) return;
            total++;
            var badge = it.badge
              ? '<sup class="apd-badge apd-badge--' + it.badge + '">' + (it.badge === 'hot' ? 'Hot' : 'New') + '</sup>'
              : '';
            itemsHtml +=
              '<li class="apd-item" data-path="' + ci + '-' + gi + '-' + ii + '">' +
                '<span class="apd-item-name" title="' + esc(it.name) + '">' +
                  '<span class="apd-item-text">' + esc(it.name) + '</span>' + badge +
                '</span>' +
                '<button type="button" class="apd-star' + (it.fav ? ' is-fav' : '') + '" ' +
                  'aria-label="' + (it.fav ? '取消收藏' : '收藏') + '" title="' + (it.fav ? '取消收藏' : '收藏') + '">' +
                  STAR_SVG +
                '</button>' +
              '</li>';
          });
          if (itemsHtml) {
            colHtml += '<section class="apd-group"><h4 class="apd-group-title">' + esc(group.title) +
              '</h4><ul class="apd-list">' + itemsHtml + '</ul></section>';
          }
        });
        html += '<div class="apd-col">' + colHtml + '</div>';
      });
      body.innerHTML = total ? '<div class="apd-cols">' + html + '</div>'
        : '<div class="apd-empty">未找到相关产品</div>';
    }

    function open() {
      render(input.value);
      document.body.classList.add('apd-open');
      trigger.classList.add('is-drawer-open');
      setTimeout(function () { input.focus(); }, 200);
    }
    function close() {
      document.body.classList.remove('apd-open');
      trigger.classList.remove('is-drawer-open');
    }
    function isOpen() { return document.body.classList.contains('apd-open'); }

    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      isOpen() ? close() : open();
    });
    mask.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) close();
    });
    input.addEventListener('input', function () { render(input.value); });

    body.addEventListener('click', function (e) {
      var star = e.target.closest('.apd-star');
      var li = e.target.closest('.apd-item');
      if (!li) return;
      var p = li.getAttribute('data-path').split('-');
      var item = COLUMNS[+p[0]][+p[1]].items[+p[2]];
      if (star) {
        item.fav = !item.fav;
        star.classList.toggle('is-fav', item.fav);
        star.setAttribute('aria-label', item.fav ? '取消收藏' : '收藏');
        star.setAttribute('title', item.fav ? '取消收藏' : '收藏');
        return;
      }
      close();
    });
  }

  initAllProductsDrawer();

  /* ==========================================================
     左侧「工作台」hover 浮层：鼠标悬停图标时从右侧展开工作台列表
     ========================================================== */
  function initWorkbenchFlyout() {
    var items = document.querySelectorAll('.icon-bar .icon-item');
    var trigger = null;
    for (var i = 0; i < items.length; i++) {
      var sp = items[i].querySelector('span');
      if (sp && sp.textContent.trim() === '工作台') { trigger = items[i]; break; }
    }
    if (!trigger) return;
    trigger.classList.add('wb-trigger');

    var WORKBENCHES = [
      '智能体工作台', 'Serverless工作台', '计算工作台', '数据库工作台',
      '存储工作台', '大数据工作台', 'AI开发工作台', '媒体云工作台'
    ];

    var panel = document.createElement('aside');
    panel.className = 'wb-flyout';
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', '工作台');
    panel.innerHTML =
      '<div class="wb-flyout-title">工作台</div>' +
      '<ul class="wb-flyout-list">' +
        WORKBENCHES.map(function (n) {
          return '<li class="wb-flyout-item" role="menuitem" tabindex="-1">' + n + '</li>';
        }).join('') +
      '</ul>';
    document.body.appendChild(panel);

    var hideTimer = null;
    function show() {
      clearTimeout(hideTimer);
      panel.classList.add('is-open');
      trigger.classList.add('is-flyout-open');
    }
    function hide() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () {
        panel.classList.remove('is-open');
        trigger.classList.remove('is-flyout-open');
      }, 120);
    }

    trigger.addEventListener('mouseenter', show);
    trigger.addEventListener('mouseleave', hide);
    panel.addEventListener('mouseenter', show);
    panel.addEventListener('mouseleave', hide);
    panel.addEventListener('click', function (e) {
      var item = e.target.closest('.wb-flyout-item');
      if (item) {
        panel.classList.remove('is-open');
        trigger.classList.remove('is-flyout-open');
        agentWbApi.open(item.textContent.trim());
      }
    });
  }

  /* ==========================================================
     智能体工作台页面（APIMKT · 项目列表）
     入口：左侧「工作台」浮层 / 总览页工作台卡片中的「智能体工作台」
     ========================================================== */
  var agentWbApi = { open: function () {} };

  function initAgentWorkbench() {
    var ICO = {
      model: '<path d="M8 1.8l5.6 3.1v6.2L8 14.2l-5.6-3.1V4.9L8 1.8z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M2.4 4.9L8 8l5.6-3.1M8 8v6.2" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
      api: '<rect x="1.8" y="2.5" width="12.4" height="11" rx="1.2" stroke="currentColor" stroke-width="1.2"/><text x="8" y="10.4" text-anchor="middle" font-size="5" font-weight="700" fill="currentColor" font-family="Arial">API</text>',
      list: '<rect x="2" y="2.5" width="3" height="3" stroke="currentColor" stroke-width="1.2"/><rect x="2" y="10.5" width="3" height="3" stroke="currentColor" stroke-width="1.2"/><path d="M7.5 4h6.5M7.5 8h6.5M7.5 12h6.5M2 8h3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
      stat: '<rect x="1.8" y="2.2" width="12.4" height="11.6" rx="1" stroke="currentColor" stroke-width="1.2"/><path d="M4 10.5l2.6-3 2.2 1.8 3.2-4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>',
      ip: '<circle cx="6.5" cy="5" r="2.6" stroke="currentColor" stroke-width="1.2"/><path d="M1.8 14c0-2.6 2.1-4.4 4.7-4.4 1 0 1.9.3 2.6.7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M10.5 10.5l3.5 3.5M14 10.5L10.5 14" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
      price: '<rect x="2.5" y="1.8" width="11" height="12.4" rx="1" stroke="currentColor" stroke-width="1.2"/><path d="M5.5 1.8v6l1.5-1.2 1.5 1.2v-6" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
      rg: '<path d="M2 3.5h2.6v10H2zM6.7 3.5h2.6v10H6.7zM11.4 3.5H14v10h-2.6z" stroke="currentColor" stroke-width="1.2"/><path d="M1.5 2h13" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>'
    };
    function svg(k) { return '<svg class="awb-mi-ico" viewBox="0 0 16 16" fill="none">' + ICO[k] + '</svg>'; }
    var ARROW = '<svg class="awb-grp-arrow" viewBox="0 0 12 12" fill="none"><path d="M4.5 2l4 4-4 4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    var AGENT_WB = '智能体工作台';

    /* 各工作台菜单（原型数据） */
    var WB_MENUS = {
      '智能体工作台': [
        { name: 'API市场 APIMKT', open: true, items: [
          { k: 'model', n: '模型服务' }, { k: 'api', n: 'API服务' }, { k: 'list', n: '项目列表', active: true },
          { k: 'stat', n: '服务使用统计' }, { k: 'ip', n: 'IP黑名单' }, { k: 'price', n: '定价和资源包' }, { k: 'rg', n: '资源组详情' }
        ] },
        { name: 'AI沙箱 Sandbox', items: [{ k: 'list', n: '沙箱列表' }, { k: 'stat', n: '使用统计' }] },
        { name: '智能体运行 AIRUN', items: [{ k: 'list', n: '运行实例' }, { k: 'stat', n: '运行监控' }] },
        { name: 'MCP市场 MCPMKT', items: [{ k: 'api', n: 'MCP服务' }, { k: 'list', n: '我的MCP' }] },
        { name: '智能体记忆 AMS', items: [{ k: 'list', n: '记忆库列表' }] },
        { name: '智能体交互 AIMI', items: [{ k: 'list', n: '应用列表' }] }
      ],
      'Serverless工作台': [
        { name: '函数计算 FC', open: true, items: [{ k: 'list', n: '函数列表', active: true }, { k: 'stat', n: '调用监控' }, { k: 'rg', n: '资源组详情' }] },
        { name: '应用引擎 SAE', items: [{ k: 'list', n: '应用列表' }, { k: 'stat', n: '运行监控' }] },
        { name: 'API网关 APIGW', items: [{ k: 'api', n: 'API管理' }, { k: 'ip', n: '访问控制' }] }
      ],
      '计算工作台': [
        { name: '云服务器 ECS', open: true, items: [{ k: 'list', n: '实例列表', active: true }, { k: 'model', n: '镜像' }, { k: 'stat', n: '监控' }, { k: 'rg', n: '资源组详情' }] },
        { name: '容器服务 CIS', items: [{ k: 'list', n: '集群列表' }, { k: 'stat', n: '集群监控' }] },
        { name: '容器镜像 CRS', items: [{ k: 'list', n: '镜像仓库' }] }
      ],
      '数据库工作台': [
        { name: '云数据库 MySQL', open: true, items: [{ k: 'list', n: '实例列表', active: true }, { k: 'stat', n: '性能监控' }, { k: 'rg', n: '资源组详情' }] },
        { name: '云数据库 Redis', items: [{ k: 'list', n: '实例列表' }, { k: 'stat', n: '性能监控' }] },
        { name: '向量数据库 VDB', items: [{ k: 'list', n: '实例列表' }] }
      ],
      '存储工作台': [
        { name: '对象存储 OBS', open: true, items: [{ k: 'list', n: 'Bucket列表', active: true }, { k: 'stat', n: '用量统计' }, { k: 'price', n: '定价和资源包' }] },
        { name: '文件存储 NAS', items: [{ k: 'list', n: '文件系统' }] },
        { name: '云硬盘 EBS', items: [{ k: 'list', n: '云硬盘列表' }, { k: 'model', n: '快照' }] }
      ],
      '大数据工作台': [
        { name: '大数据开发 DI', open: true, items: [{ k: 'list', n: '项目列表', active: true }, { k: 'stat', n: '任务运维' }] },
        { name: '数据湖 DLK', items: [{ k: 'list', n: '数据目录' }] },
        { name: '实时计算 RTC', items: [{ k: 'list', n: '作业列表' }, { k: 'stat', n: '作业监控' }] }
      ],
      'AI开发工作台': [
        { name: 'AI开发平台 TAI', open: true, items: [{ k: 'list', n: '开发环境', active: true }, { k: 'model', n: '模型管理' }, { k: 'stat', n: '训练任务' }] },
        { name: '在线推理 INF', items: [{ k: 'api', n: '推理服务' }, { k: 'stat', n: '服务监控' }] },
        { name: '数据标注 LBL', items: [{ k: 'list', n: '标注任务' }] }
      ],
      '媒体云工作台': [
        { name: '视频服务 VS', open: true, items: [{ k: 'list', n: '媒资管理', active: true }, { k: 'stat', n: '用量统计' }] },
        { name: '直播服务 LIVE', items: [{ k: 'list', n: '域名管理' }, { k: 'stat', n: '直播监控' }] },
        { name: '实时音视频 RTC', items: [{ k: 'list', n: '应用列表' }] }
      ]
    };

    /* 相关工作台推荐：由后台配置下发（此处为模拟的后台配置数据） */
    var RELATED_WB_CONFIG = {
      '智能体工作台': ['AI开发工作台', 'Serverless工作台', '计算工作台'],
      'Serverless工作台': ['智能体工作台', '计算工作台', '存储工作台'],
      '计算工作台': ['存储工作台', '数据库工作台', 'Serverless工作台'],
      '数据库工作台': ['计算工作台', '存储工作台', '大数据工作台'],
      '存储工作台': ['计算工作台', '媒体云工作台', '大数据工作台'],
      '大数据工作台': ['数据库工作台', '存储工作台', 'AI开发工作台'],
      'AI开发工作台': ['智能体工作台', '大数据工作台', '计算工作台'],
      '媒体云工作台': ['存储工作台', '计算工作台']
    };
    var WB_COLORS = {
      '智能体工作台': '#1E7BFF', 'Serverless工作台': '#7A5AF8', '计算工作台': '#13A8A8', '数据库工作台': '#FA8C16',
      '存储工作台': '#2F9E44', '大数据工作台': '#E8590C', 'AI开发工作台': '#D6336C', '媒体云工作台': '#0C8CE9'
    };

    var currentWb = AGENT_WB;
    var MENU = WB_MENUS[AGENT_WB];

    var PROJECTS = [
      { name: 'app-w827m', note: '', services: ['图像检测'], appid: 'app_175889180786673689830572', status: '有效', creator: 'shenhuanhuan', time: '2025-09-26 21:03:28' },
      { name: 'test', note: '', services: ['文件在线解压', '语音识别(海外)', '文本翻译', '图像检测'], appid: 'app_173873973851021162394463', status: '有效', creator: '3375852737', time: '2025-02-05 15:15:39' }
    ];

    var COPY = '<svg class="awb-copy" viewBox="0 0 16 16" fill="none" title="复制"><rect x="5" y="4.5" width="7.5" height="9.5" rx="1" stroke="currentColor" stroke-width="1.3"/><path d="M3.5 11.5V3a1 1 0 011-1h6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';

    function buildMenu(menu) {
      return menu.map(function (g, gi) {
        return '<div class="awb-grp' + (g.open ? ' is-open' : '') + '" data-g="' + gi + '">' +
          '<div class="awb-grp-hd"><span>' + g.name + '</span>' + ARROW + '</div>' +
          '<div class="awb-grp-bd">' + g.items.map(function (it) {
            return '<div class="awb-mi' + (it.active ? ' active' : '') + '">' + svg(it.k) + '<span>' + it.n + '</span></div>';
          }).join('') + '</div></div>';
      }).join('');
    }
    var menuHtml = buildMenu(MENU);

    var REL_ARROW = '<svg class="awb-rel-arrow" viewBox="0 0 12 12" fill="none"><path d="M4.5 2l4 4-4 4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    function buildRelated(wb) {
      var list = (RELATED_WB_CONFIG[wb] || []).filter(function (n) { return n !== wb && WB_MENUS[n]; });
      if (!list.length) return '';
      return '<div class="awb-rel-title">相关工作台</div>' +
        '<div class="awb-rel-list">' + list.map(function (n) {
          return '<a class="awb-rel-item" href="#" data-wb="' + n + '" title="前往' + n + '">' +
            '<span class="awb-rel-ico" style="background:' + (WB_COLORS[n] || '#1E7BFF') + '">' + n.charAt(0) + '</span>' +
            '<span class="awb-rel-name">' + n + '</span>' + REL_ARROW + '</a>';
        }).join('') + '</div>';
    }
    function firstActive(menu) {
      for (var i = 0; i < menu.length; i++) for (var j = 0; j < menu[i].items.length; j++) if (menu[i].items[j].active) return menu[i].items[j].n;
      return menu[0].items[0].n;
    }

    var stepIco = [
      '<svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="20" fill="#EAF3FF"/><rect x="10" y="12" width="20" height="16" rx="2" fill="#5AA2FF"/><rect x="10" y="12" width="20" height="5" rx="2" fill="#1E7BFF"/><rect x="13" y="20" width="9" height="2" rx="1" fill="#fff"/><rect x="13" y="24" width="6" height="2" rx="1" fill="#D6E8FF"/></svg>',
      '<svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="20" fill="#EAF3FF"/><circle cx="21" cy="19" r="9" fill="#5AA2FF"/><path d="M12 28l8-8" stroke="#1E7BFF" stroke-width="3" stroke-linecap="round"/><path d="M17 15.5a5 5 0 017.5 1" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
      '<svg viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="20" fill="#EAF3FF"/><path d="M20 9l9 5v12l-9 5-9-5V14l9-5z" fill="#5AA2FF"/><path d="M20 15l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L20 15z" fill="#fff"/></svg>'
    ];
    var CHEV = '<svg class="awb-step-sep" viewBox="0 0 12 12" fill="none"><path d="M4.5 2l4 4-4 4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    function step(i, t, d, l) {
      return '<div class="awb-step"><span class="awb-step-ico">' + stepIco[i] + '</span><div><div class="awb-step-t">' + t +
        '</div><div class="awb-step-d">' + d + '<a href="#">' + l + '</a></div></div></div>';
    }

    var page = document.createElement('div');
    page.className = 'agent-wb-page';
    page.id = 'agent-wb-page';
    page.hidden = true;
    page.innerHTML =
      '<aside class="sidebar awb-sidebar">' +
        '<div class="sidebar-title awb-title"><span class="awb-title-text">智能体工作台</span>' +
          '<button type="button" class="awb-fav" aria-label="收藏" title="收藏"><svg viewBox="0 0 18 18" fill="none"><path d="M9 2.3l2 4.1 4.5.6-3.3 3.2.8 4.5L9 12.6l-4 2.1.8-4.5L2.5 7l4.5-.6L9 2.3z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg></button>' +
        '</div>' +
        '<div class="menu awb-menu">' + menuHtml + '</div>' +
        '<div class="awb-related" id="awb-related">' + buildRelated(AGENT_WB) + '</div>' +
      '</aside>' +
      '<main class="main-content">' +
        '<div class="page-title-bar awb-title-bar"><h1 class="page-title">项目列表</h1><a class="page-title-doc" href="#">APIMKT 帮助文档</a></div>' +
        '<div class="content-body awb-generic-body" id="awb-generic" hidden>' +
          '<section class="awb-card awb-generic-card">' +
            '<div class="awb-generic-ico" id="awb-generic-ico"></div>' +
            '<div class="awb-generic-t" id="awb-generic-t"></div>' +
            '<div class="awb-generic-d">该工作台页面为原型演示，具体内容以实际产品为准</div>' +
          '</section>' +
        '</div>' +
        '<div class="content-body" id="awb-agent-body">' +
          '<section class="awb-card awb-guide is-open">' +
            '<div class="awb-guide-hd"><span>使用教程</span><svg class="awb-guide-arrow" viewBox="0 0 12 12" fill="none"><path d="M2 7.5L6 3.5l4 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
            '<div class="awb-guide-bd">' +
              step(0, '创建项目', '选择所需要的服务，详见', '创建项目') + CHEV +
              step(1, '项目授权', '支持AK/SK和APIKey两种鉴权方式，详见', '鉴权说明') + CHEV +
              step(2, '调用服务', '根据API接口文档构造请求，详见', '调用规范') +
            '</div>' +
          '</section>' +
          '<section class="awb-card awb-list">' +
            '<div class="card-toolbar awb-toolbar">' +
              '<div class="search-box awb-search"><input type="text" id="awb-search" placeholder="请输入项目名称或apiKey" aria-label="请输入项目名称或apiKey">' +
                '<button class="search-btn" type="button" aria-label="搜索"><svg viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="4.6" stroke="currentColor" stroke-width="1.3"/><path d="M10.5 10.5l3 3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg></button></div>' +
              '<button class="btn-primary" type="button" id="awb-create">创建项目</button>' +
            '</div>' +
            '<div class="table-wrap">' +
              '<table class="data-table awb-table"><colgroup>' +
                '<col style="width:14%"><col style="width:14%"><col style="width:14%"><col style="width:14%"><col style="width:7%"><col style="width:9%"><col style="width:12%"><col style="width:14%">' +
              '</colgroup><thead><tr><th>项目名称</th><th>项目备注</th><th>调用服务</th><th>APPID</th><th>状态</th><th>创建人</th><th>创建时间</th><th>操作</th></tr></thead>' +
              '<tbody id="awb-tbody"></tbody></table>' +
              '<div class="empty-tip" id="awb-empty" hidden>暂无匹配的项目</div>' +
            '</div>' +
            '<div class="pagination">' +
              '<div class="page-summary">共 <span class="num" id="awb-total">0</span> 条记录 第 <span class="num">1</span> / 1 页</div>' +
              '<div class="page-controls">' +
                '<button class="page-btn nav" type="button" disabled aria-label="上一页"><svg viewBox="0 0 12 12" fill="none"><path d="M7.5 2L3.5 6l4 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
                '<div class="pager"><button class="page-btn active awb-page-on" type="button">1</button></div>' +
                '<button class="page-btn nav" type="button" disabled aria-label="下一页"><svg viewBox="0 0 12 12" fill="none"><path d="M4.5 2l4 4-4 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
                '<div class="page-size"><select aria-label="每页条数"><option>10 条/页</option><option>20 条/页</option><option>50 条/页</option></select></div>' +
                '<div class="page-jump"><span>跳至</span><input type="text" aria-label="跳至页码"><span>页</span></div>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</main>';
    document.querySelector('.app').appendChild(page);

    var tbody = page.querySelector('#awb-tbody');
    var expanded = {};
    function render() {
      var q = page.querySelector('#awb-search').value.trim().toLowerCase();
      var list = PROJECTS.filter(function (p) {
        return !q || p.name.toLowerCase().indexOf(q) > -1 || p.appid.toLowerCase().indexOf(q) > -1;
      });
      tbody.innerHTML = list.map(function (p) {
        var idx = PROJECTS.indexOf(p);
        var more = p.services.length > 2;
        var shown = more && !expanded[idx] ? p.services.slice(0, 2) : p.services;
        return '<tr>' +
          '<td><a class="awb-link" href="#">' + p.name + '</a>' + COPY + '</td>' +
          '<td>' + (p.note || '') + '</td>' +
          '<td><div class="awb-svc"><div class="awb-svc-list">' + shown.map(function (s) { return '<a class="awb-link" href="#">' + s + '</a>'; }).join('') + '</div>' +
            (more ? '<a class="awb-expand" href="#" data-i="' + idx + '">' + (expanded[idx] ? '收起' : '展开') +
              '<svg viewBox="0 0 12 12" fill="none" class="' + (expanded[idx] ? 'up' : '') + '"><path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></a>' : '') +
          '</div></td>' +
          '<td class="awb-appid">' + p.appid + '<br>' + COPY + '</td>' +
          '<td>' + p.status + '</td>' +
          '<td>' + p.creator + '</td>' +
          '<td>' + p.time + '</td>' +
          '<td><div class="row-actions awb-actions"><a href="#">编辑</a><a href="#" data-del="' + idx + '">删除</a><a href="#">使用统计</a></div></td>' +
        '</tr>';
      }).join('');
      page.querySelector('#awb-total').textContent = list.length;
      page.querySelector('#awb-empty').hidden = list.length > 0;
    }
    render();

    page.querySelector('#awb-search').addEventListener('input', render);

    /* 切换到指定工作台：更新标题、菜单、相关工作台推荐与主内容区 */
    function switchWb(wb) {
      if (!WB_MENUS[wb]) wb = AGENT_WB;
      currentWb = wb;
      var menu = WB_MENUS[wb];
      var isAgent = wb === AGENT_WB;
      var menuName = firstActive(menu);
      page.querySelector('.awb-title-text').textContent = wb;
      page.querySelector('.awb-menu').innerHTML = buildMenu(menu);
      page.querySelector('.awb-menu').scrollTop = 0;
      page.querySelector('#awb-related').innerHTML = buildRelated(wb);
      page.querySelector('.awb-fav').classList.remove('is-fav');
      page.querySelector('.awb-title-bar .page-title').textContent = menuName;
      var code = (menu[0].name.split(' ')[1] || menu[0].name);
      page.querySelector('.page-title-doc').textContent = code + ' 帮助文档';
      page.querySelector('#awb-agent-body').hidden = !isAgent;
      page.querySelector('#awb-generic').hidden = isAgent;
      if (!isAgent) updateGeneric(menuName);
    }
    function updateGeneric(menuName) {
      var ico = page.querySelector('#awb-generic-ico');
      ico.textContent = currentWb.charAt(0);
      ico.style.background = WB_COLORS[currentWb] || '#1E7BFF';
      page.querySelector('#awb-generic-t').textContent = currentWb + ' · ' + menuName;
    }

    page.addEventListener('click', function (e) {
      var t;
      if ((t = e.target.closest('.awb-rel-item'))) {
        e.preventDefault();
        switchWb(t.getAttribute('data-wb'));
        return;
      }
      if ((t = e.target.closest('.awb-grp-hd'))) { t.parentNode.classList.toggle('is-open'); return; }
      if ((t = e.target.closest('.awb-mi'))) {
        page.querySelectorAll('.awb-mi').forEach(function (m) { m.classList.toggle('active', m === t); });
        page.querySelector('.awb-title-bar .page-title').textContent = t.textContent.trim();
        if (currentWb !== AGENT_WB) updateGeneric(t.textContent.trim());
        return;
      }
      if ((t = e.target.closest('.awb-guide-hd'))) { t.parentNode.classList.toggle('is-open'); return; }
      if ((t = e.target.closest('.awb-fav'))) { t.classList.toggle('is-fav'); return; }
      if ((t = e.target.closest('.awb-expand'))) {
        e.preventDefault();
        var i = t.getAttribute('data-i');
        expanded[i] = !expanded[i];
        render();
        return;
      }
      if (e.target.closest('.awb-copy')) { toast('复制成功'); return; }
      if ((t = e.target.closest('[data-del]'))) {
        e.preventDefault();
        var p = PROJECTS[+t.getAttribute('data-del')];
        openConfirm('确定删除项目「' + p.name + '」吗？删除后不可恢复。', function () {
          PROJECTS.splice(PROJECTS.indexOf(p), 1);
          expanded = {};
          render();
          toast('删除成功');
        }, { title: '删除项目', okText: '确定删除' });
        return;
      }
      if (e.target.closest('#awb-create')) { toast('创建项目功能演示'); return; }
      if (e.target.closest('a[href="#"]')) e.preventDefault();
    });

    function open(wb) {
      hidePages('ecs-page', 'ticket-page', 'profile-page', 'org-page');
      switchWb(typeof wb === 'string' ? wb : AGENT_WB);
      var dashPage = $('dashboard-page');
      if (dashPage && !dashPage.hidden) {
        document.querySelectorAll('.nav-btn').forEach(function (b) {
          if (b.textContent.indexOf('工作台总览') > -1) b.click();
        });
      }
      page.hidden = false;
    }
    function close() { page.hidden = true; }
    agentWbApi.open = open;

    // 离开：顶部导航 / 访问控制菜单
    document.querySelectorAll('.nav-btn:not(.rg-switch-btn), .menu-link[data-page]').forEach(function (n) {
      n.addEventListener('click', close);
    });

    // 总览页工作台卡片入口
    document.querySelectorAll('.dash-wb-card').forEach(function (c) {
      var n = c.textContent.trim();
      if (WB_MENUS[n]) {
        c.addEventListener('click', function (e) { e.preventDefault(); open(n); });
      }
    });
  }

  initAgentWorkbench();
  initWorkbenchFlyout();

  function initEcs() {
    var menu = [
      ['云服务器', 'M4 12a3 3 0 0 1 0-6 4.5 4.5 0 0 1 8.8 1A3 3 0 0 1 12 13M5 8h6v6H5zM5 11h6', 'overview'],
      ['云硬盘', 'M1 1h5v5H1zM1 10h5v5H1zM8 2h7M8 5h7M8 11h7M8 14h7'],
      ['快照', 'M1 4h4l1-2h4l1 2h4v10H1zM11 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
      ['镜像', 'M1 2h5v10H1zM10 2h5v10h-5zM2 15h12M4 5v4m8-4v4'],
      ['主机回收站', 'M2 4h12M6 2h4M4 4v10h8V4M7 6v6m2-6v6'],
      ['云硬盘回收站', 'M2 4h12M6 2h4M4 4v10h8V4M7 6v6m2-6v6'],
      ['安全组', 'M8 1l6 3v5q-1 4-6 6-5-2-6-6V4zM5 5h6M5 8h6M5 11h6'],
      ['弹性伸缩', 'M15 8a7 7 0 1 1-7-7M9 7l5-5m-5 0h5v5M7 9l-4 4', '', 'child'],
      ['web服务器', 'M1 1h14v5H1zM1 8h14v6H1zM3 3h2M3 10h2', '', 'child'],
      ['图床', 'M1 1h14v14H1zM1 11l4-4 4 4 3-3 3 3M10 4h2v2h-2z'],
      ['托管集群服务', 'M2 4a6 3 0 1 0 12 0 6 3 0 1 0-12 0v8a6 3 0 0 0 12 0V4M2 8a6 3 0 0 0 12 0'],
      ['代码发布（Furion）', 'M6 2H1v12h14V8M6 6 3 9l3 3m4-6 3 3-3 3M9 3h6m-3-3v6'],
      ['定时任务管理', 'M7 14H1V2h12v5M3 5h8M3 8h4M15 11a4 4 0 1 1-8 0 4 4 0 1 1 8 0M11 9v2l2 1'],
      ['定价和资源包', 'M2 2h12v13H2zM5 1v4m6-4v4M4 8h8M4 11h5', 'pricing'],
      ['资源组详情', 'M1 1h3v14H1zM6 1h3v14H6zM10 2l3-1 2 13-3 1z']
    ];
    var menuEl = $('ecs-menu');
    menuEl.innerHTML = menu.map(function (item) {
      var view = item[2] || '';
      return '<button type="button" class="ecs-menu-item' + (view === 'overview' ? ' active' : '') + '"' +
        (view ? ' data-ecs-view="' + view + '"' : '') +
        (view === 'overview' ? ' aria-current="page"' : '') + '>' +
        '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + item[1] + '"/></svg>' +
        '<span class="ecs-menu-label">' + item[0] + '</span>' +
        (item[3] === 'child' ? '<span class="ecs-menu-arrow" aria-hidden="true">›</span>' : '') +
        '</button>';
    }).join('');
    var relatedProducts = [
      { name: '云硬盘 CDS', items: ['云硬盘', '快照', '云硬盘回收站', '定价和资源包', '资源组详情'] },
      { name: '专有网络 VPC', items: ['专有网络', '子网', '路由表', '安全组', '资源组详情'] },
      { name: '负载均衡 SLB', items: ['负载均衡实例', '监听器', '后端服务器组', '资源组详情'] },
      { name: '弹性公网 EIP', items: ['弹性公网 IP', '共享带宽', '定价和资源包', '资源组详情'] }
    ];
    var icons = new Map(menu.map(function (item) { return [item[0], item[1]]; }));
    icons.set('专有网络', 'M6 1h4v4H6zM1 11h4v4H1zM11 11h4v4h-4zM8 5v3M3 11V8h10v3');
    icons.set('子网', 'M1 1h5v5H1zM10 10h5v5h-5zM6 3h7v7M3 6v7h7');
    icons.set('路由表', 'M1 5h13l-3-3m4 9H2l3 3');
    icons.set('负载均衡实例', 'M1 6h4v4H1zM11 1h4v4h-4zM11 11h4v4h-4zM5 8h3M11 3H8v10h3');
    icons.set('监听器', 'M8 14V8M5 5a4 4 0 0 0 0 6m6-6a4 4 0 0 1 0 6M3 3a7 7 0 0 0 0 10M13 3a7 7 0 0 1 0 10');
    icons.set('后端服务器组', icons.get('web服务器'));
    icons.set('弹性公网 IP', 'M1 8a7 7 0 1 0 14 0 7 7 0 1 0-14 0h14M8 1C4 4 4 12 8 15 12 12 12 4 8 1Z');
    icons.set('共享带宽', 'M4 14V2L1 5m3-3 3 3m5-3v12l-3-3m3 3 3-3');
    var related = document.createElement('section');
    related.className = 'ecs-related';
    related.innerHTML = '<h2>相关产品</h2>';
    relatedProducts.forEach(function (product) {
      var group = document.createElement('details');
      var summary = document.createElement('summary');
      summary.textContent = product.name;
      group.appendChild(summary);
      product.items.forEach(function (label) {
        var row = document.createElement('div');
        if (icons.has(label)) {
          row.innerHTML = '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="' + icons.get(label) + '"/></svg>';
        }
        row.append(label);
        group.appendChild(row);
      });
      group.addEventListener('toggle', function () {
        if (group.open) group.scrollIntoView({ block: 'nearest' });
      });
      related.appendChild(group);
    });
    if (relatedProducts.length) menuEl.appendChild(related);
    $('ecs-star').addEventListener('click', function () {
      var selected = this.getAttribute('aria-pressed') !== 'true';
      this.setAttribute('aria-pressed', selected);
      this.textContent = selected ? '★' : '☆';
    });
    var ticks = '';
    for (var tick = 0; tick <= 20; tick++) {
      var angle = tick * 12 - 120;
      var radians = angle * Math.PI / 180;
      ticks += '<path transform="rotate(' + angle + ' 140 130)" d="M140 23v' + (tick % 4 ? 7 : 12) + '" stroke="#8599af"/>';
      if (tick % 4 === 0) ticks += '<text x="' + (140 + 86 * Math.sin(radians)) + '" y="' + (134 - 86 * Math.cos(radians)) + '">' + tick * 5 + '</text>';
    }
    $('ecs-ticks').innerHTML = ticks;
    var tabs = $('ecs-tabs').querySelectorAll('button:not(#ecs-refresh)');
    function table(title, columns, message) {
      return '<h3>' + title + '</h3><table><thead><tr><th>' + columns.join('</th><th>') +
        '</th></tr></thead><tbody><tr><td colspan="' + columns.length + '">' + message + '</td></tr></tbody></table>';
    }
    var fields = ['等级', '漏洞类型', '发现时间', '漏洞联系人', '操作'];
    var healthy = '您的机器整体表现健康，暂无漏洞及风险，请继续保持！';
    var panels = [
      table('Server漏洞', ['主机名/IP'].concat(fields), healthy) + table('Web 漏洞', ['URL'].concat(fields), healthy),
      table('云服务器', ['主机名/IP', '配置', '状态', '创建时间', '负责人', '操作'], '暂无云服务器'),
      table('消费明细', ['产品', '资源名称', '计费方式', '账期', '金额', '操作'], '暂无消费记录')
    ];
    tabs.forEach(function (tab, position) {
      tab.addEventListener('click', function () {
        tabs.forEach(function (item) { item.classList.toggle('active', item === tab); });
        $('ecs-tables').innerHTML = panels[position];
      });
    });
    $('ecs-refresh').addEventListener('click', function () {
      $('ecs-tabs').querySelector('.active').click();
      toast('已刷新');
    });

    var overviewView = $('ecs-overview-view');
    var pricingView = $('ecs-pricing-view');
    var currentPage = $('ecs-current-page');

    function showEcsView(view) {
      var isPricing = view === 'pricing';
      overviewView.hidden = isPricing;
      pricingView.hidden = !isPricing;
      currentPage.textContent = isPricing ? '定价和资源包' : '项目概览';
      menuEl.querySelectorAll('.ecs-menu-item').forEach(function (item) {
        var active = item.getAttribute('data-ecs-view') === (isPricing ? 'pricing' : 'overview');
        item.classList.toggle('active', active);
        if (active) {
          item.setAttribute('aria-current', 'page');
        } else {
          item.removeAttribute('aria-current');
        }
      });
      $('ecs-scroll').scrollTop = 0;
    }

    ecsOpenOverview = function () {
      showEcsView('overview');
      menuEl.querySelectorAll('details[open]').forEach(function (group) { group.open = false; });
      menuEl.scrollTop = 0;
      $('ecs-scroll').scrollTop = 0;
      $('ecs-tabs').firstElementChild.click();
    };

    menuEl.addEventListener('click', function (event) {
      var item = event.target.closest('.ecs-menu-item');
      if (!item) return;
      var view = item.getAttribute('data-ecs-view');
      if (!view) {
        toast(item.querySelector('.ecs-menu-label').textContent + '页面暂未接入原型');
        return;
      }
      showEcsView(view);
    });

    // 按量计费项：按关联关系分组，标准价 + 官方折扣 + 用户专属折扣（10.00 折 = 不打折）
    var ECS_PRICE_GROUPS = [
      { id: 'instance', name: '实例规格', desc: '按实例规格与运行时长计费' },
      { id: 'network', name: '公网网络', desc: '公网流量与固定带宽' },
      { id: 'storage', name: '块存储', desc: '系统盘与快照存储' }
    ];
    var ECS_PRICES = [
      { group: 'instance', name: '[ECS]通用型 g6 实例', tag: '默认', price: 0.42, unit: '1小时', official: 10, mine: 10 },
      { group: 'instance', name: '[ECS]计算型 c6 实例', tag: '默认', price: 0.68, unit: '1小时', official: 9.5, mine: 9.5 },
      { group: 'instance', name: '[ECS]内存型 r6 实例', tag: '默认', price: 0.82, unit: '1小时', official: 10, mine: 9 },
      { group: 'instance', name: '[ECS]GPU 计算型 gn7 实例', tag: '默认', price: 12.6, unit: '1小时', official: 10, mine: 10 },
      { group: 'network', name: '[ECS]公网出流量', tag: '默认', price: 0.8, unit: '1GB', official: 10, mine: 10 },
      { group: 'network', name: '[ECS]公网固定带宽', tag: '默认', price: 0.063, unit: '1Mbps·小时', official: 10, mine: 8.5 },
      { group: 'storage', name: '[ECS]系统盘 SSD', tag: '默认', price: 0.0014, unit: '1GB·小时', official: 10, mine: 10 },
      { group: 'storage', name: '[ECS]快照存储', tag: '默认', price: 0.00017, unit: '1GB·小时', official: 10, mine: 10 }
    ];
    var priceBody = $('ecs-price-body');
    var priceSortBtn = $('ecs-price-sort');
    var collapsedPriceGroups = {};

    function fmtUnitPrice(value, unit) {
      var text = String(Math.round(value * 100000) / 100000);
      return '￥' + text + '/' + unit;
    }

    function fmtUnitPriceHtml(value, unit) {
      var text = String(Math.round(value * 100000) / 100000);
      return '<span class="ecs-money-amount">￥' + text + '</span><span class="ecs-money-unit">/' + escapeHtml(unit) + '</span>';
    }

    function renderEcsPrices() {
      var sort = priceSortBtn.getAttribute('data-sort');
      priceBody.innerHTML = ECS_PRICE_GROUPS.map(function (group, groupIndex) {
        var rows = ECS_PRICES.filter(function (row) { return row.group === group.id; });
        if (sort !== 'none') {
          rows.sort(function (a, b) {
            var cmp = a.name.localeCompare(b.name, 'zh-CN');
            return sort === 'asc' ? cmp : -cmp;
          });
        }
        var collapsed = !!collapsedPriceGroups[group.id];
        var groupDomId = 'ecs-price-group-' + group.id;
        var header = '<tr class="ecs-price-group-row' + (groupIndex > 0 ? ' is-after-group' : '') + '">' +
          '<td colspan="5"><button type="button" class="ecs-price-group-toggle" data-price-group="' + group.id + '"' +
            ' aria-expanded="' + (!collapsed) + '" aria-controls="' + groupDomId + '">' +
            '<span class="ecs-price-group-chevron" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></span>' +
            '<span class="ecs-price-group-name">' + escapeHtml(group.name) + '</span>' +
            '<span class="ecs-price-group-count">' + rows.length + ' 项</span>' +
            '<span class="ecs-price-group-desc">' + escapeHtml(group.desc) + '</span>' +
          '</button></td></tr>';
        var bodyRows = collapsed ? '' : rows.map(function (row, rowIndex) {
          return '<tr class="ecs-price-row' + (rowIndex === rows.length - 1 ? ' is-group-end' : '') + '">' +
            '<td><span class="ecs-price-name">' + escapeHtml(row.name) + '</span></td>' +
            '<td><span class="ecs-tag">' + escapeHtml(row.tag) + '</span></td>' +
            '<td><span class="ecs-money">' + fmtUnitPriceHtml(row.price, row.unit) + '</span></td>' +
            '<td><div class="ecs-discount"><b>' + row.official.toFixed(2) + '</b>' +
              '<small class="ecs-discount-label">官方折扣价：</small><small class="ecs-discount-value">' + fmtUnitPriceHtml(row.price * row.official / 10, row.unit) + '</small></div></td>' +
            '<td><div class="ecs-discount"><b>' + row.mine.toFixed(2) + '</b>' +
              '<small class="ecs-discount-label">购买价：</small><small class="ecs-discount-value">' + fmtUnitPriceHtml(row.price * row.mine / 10, row.unit) + '</small></div></td>' +
            '</tr>';
        }).join('');
        return '<tbody class="ecs-price-group' + (collapsed ? ' is-collapsed' : '') + '" id="' + groupDomId + '">' + header + bodyRows + '</tbody>';
      }).join('');
    }

    priceBody.addEventListener('click', function (event) {
      var toggle = event.target.closest('.ecs-price-group-toggle');
      if (!toggle) return;
      var groupId = toggle.getAttribute('data-price-group');
      collapsedPriceGroups[groupId] = !collapsedPriceGroups[groupId];
      renderEcsPrices();
      var nextToggle = priceBody.querySelector('.ecs-price-group-toggle[data-price-group="' + groupId + '"]');
      if (nextToggle) nextToggle.focus();
    });

    priceSortBtn.addEventListener('click', function () {
      var next = { none: 'asc', asc: 'desc', desc: 'none' }[priceSortBtn.getAttribute('data-sort')];
      priceSortBtn.setAttribute('data-sort', next);
      renderEcsPrices();
    });

    // 可售资源包：默认按名称排序，“最新”按上架日期倒序
    var ECS_PACKAGE_TYPES = [
      {
        name: '共享型虚拟机_总价节省包_国内',
        desc: '不适用于“抢占式实例”、“轻量应用型”规格，以及“海外地域”的按量计费实例',
        deductionLabel: '每小时抵扣',
        deductionValue: '￥ 10',
        durationLabel: '持续抵扣',
        durationValue: '30天',
        discount: '3.70 折',
        price: '2664',
        standardPrice: '7200',
        date: '2026-10-12'
      },
      {
        name: '裸金属CPU_总价节省包_100_国内',
        desc: '不适用于“整机租赁”、“自主采购”型计费方式的裸金属实例',
        deductionLabel: '每天抵扣',
        deductionValue: '￥ 100',
        durationLabel: '持续抵扣',
        durationValue: '30天',
        discount: '5.90 折',
        price: '1770',
        standardPrice: '3000',
        date: '2026-11-26'
      },
      {
        name: '企业型1代虚拟机_总价节省包_国内',
        desc: '不适用于“抢占式实例”、“轻量应用型”规格，以及“海外地域”的按量计费实例',
        deductionLabel: '每小时抵扣',
        deductionValue: '￥ 10',
        durationLabel: '持续抵扣',
        durationValue: '30天',
        discount: '3.65 折',
        price: '2628',
        standardPrice: '7200',
        date: '2026-12-05'
      },
      {
        name: '企业型2代虚拟机_总价节省包_国内',
        desc: '不适用于“抢占式实例”、“轻量应用型”规格，以及“海外地域”的按量计费实例',
        deductionLabel: '每小时抵扣',
        deductionValue: '￥ 10',
        durationLabel: '持续抵扣',
        durationValue: '30天',
        discount: '4.00 折',
        price: '2880',
        standardPrice: '7200',
        date: '2026-12-18'
      }
    ];
    var ECS_OWNED_PACKAGES = [
      { id: 'ECS-CPU-202612-001', name: '计算资源包', total: '1,000 核时', remaining: '328 核时', used: 67, expires: '2027-03-31 23:59', active: true },
      { id: 'ECS-NET-202612-002', name: '公网流量包', total: '500 GB', remaining: '164 GB', used: 67, expires: '2027-06-30 23:59', active: true },
      { id: 'ECS-CPU-202611-003', name: '计算资源包', total: '2,000 核时', remaining: '0 核时', used: 100, expires: '2026-11-30 23:59', active: false }
    ];

    var pkgList = $('ecs-pkg-cards');
    var pkgSortBtns = pricingView.querySelectorAll('[data-pkg-sort]');
    function renderEcsPackages(sort) {
      var items = ECS_PACKAGE_TYPES.slice().sort(function (a, b) {
        return sort === 'latest' ? b.date.localeCompare(a.date) : a.name.localeCompare(b.name, 'zh-CN');
      });
      if (!items.length) {
        pkgList.innerHTML = '<div class="ecs-pkg-empty">' +
          '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M24 6l16 8v20l-16 8-16-8V14z" fill="#eef2f7" stroke="#c9d3de"/><path d="M8 14l16 8 16-8M24 22v20" stroke="#c9d3de"/></svg>' +
          '<span>暂无数据</span></div>';
        return;
      }
      pkgList.innerHTML = '<div class="ecs-pkg-grid">' + items.map(function (item) {
        return '<article class="ecs-pkg-card">' +
          '<span class="ecs-pkg-ribbon">总价节省</span>' +
          '<h3 class="ecs-pkg-card__title" title="' + escapeHtml(item.name) + '">' + escapeHtml(item.name) + '</h3>' +
          '<p class="ecs-pkg-card__desc" title="' + escapeHtml(item.desc) + '">' + escapeHtml(item.desc) + '</p>' +
          '<div class="ecs-pkg-card__deduction">' +
            '<div class="ecs-pkg-deduct-row"><span>' + escapeHtml(item.deductionLabel) + '</span><strong>' + escapeHtml(item.deductionValue) + '</strong></div>' +
            '<div class="ecs-pkg-deduct-row"><span>' + escapeHtml(item.durationLabel) + '</span><strong>' + escapeHtml(item.durationValue) + '</strong></div>' +
          '</div>' +
          '<div class="ecs-pkg-card__price-row">' +
            '<div class="ecs-pkg-card__prices">' +
              '<span class="ecs-pkg-discount">' + escapeHtml(item.discount) + '</span>' +
              '<div class="ecs-pkg-purchase">购买价：<strong><small>￥</small>' + escapeHtml(item.price) + '</strong></div>' +
              '<div class="ecs-pkg-standard">官方标准价：<s class="ecs-pkg-standard-price">￥ ' + escapeHtml(item.standardPrice) + '</s></div>' +
            '</div>' +
            '<button type="button" class="btn-primary ecs-pkg-buy" data-pkg-name="' + escapeHtml(item.name) + '">立即购买</button>' +
          '</div>' +
          '</article>';
      }).join('') + '</div>';
    }
    pkgSortBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        pkgSortBtns.forEach(function (b) { b.classList.toggle('active', b === btn); });
        renderEcsPackages(btn.getAttribute('data-pkg-sort'));
      });
    });
    renderEcsPackages('name');

    var ECS_DEDUCTIONS = [
      { time: '2026-12-21 23:00', pkg: 'ECS-CPU-202612-001', item: '[ECS]通用型 g6 实例', res: 'ins-8f2k1a', usage: '24 核时', amount: '10.08' },
      { time: '2026-12-21 23:00', pkg: 'ECS-NET-202612-002', item: '[ECS]公网出流量', res: 'eip-3c9d70', usage: '12.6 GB', amount: '10.08' },
      { time: '2026-12-20 23:00', pkg: 'ECS-CPU-202612-001', item: '[ECS]计算型 c6 实例', res: 'ins-2m7q5e', usage: '16 核时', amount: '10.34' },
      { time: '2026-12-20 23:00', pkg: 'ECS-NET-202612-002', item: '[ECS]公网出流量', res: 'eip-3c9d70', usage: '9.4 GB', amount: '7.52' }
    ];
    $('ecs-deduct-body').innerHTML = ECS_DEDUCTIONS.map(function (d) {
      return '<tr><td>' + d.time + '</td><td>' + d.pkg + '</td><td>' + escapeHtml(d.item) + '</td><td>' + d.res +
        '</td><td>' + d.usage + '</td><td><span class="ecs-money">' + d.amount + '</span></td></tr>';
    }).join('');
    $('ecs-deduct-count').textContent = '共 ' + ECS_DEDUCTIONS.length + ' 条';
    $('ecs-pkg-body').innerHTML = ECS_OWNED_PACKAGES.map(function (item) {
      var statusClass = item.active ? 'active' : 'expired';
      return '<tr>' +
        '<td>' + escapeHtml(item.id) + '</td>' +
        '<td>' + escapeHtml(item.name) + '</td>' +
        '<td>' + escapeHtml(item.total) + ' / ' + escapeHtml(item.remaining) + '</td>' +
        '<td><span class="ecs-pkg-usage' + (item.active ? '' : ' is-expired') + '">' +
          '<span class="ecs-pkg-progress"><i style="width:' + item.used + '%"></i></span>' +
          '<strong>' + item.used + '%</strong></span></td>' +
        '<td>' + escapeHtml(item.expires) + '</td>' +
        '<td><span class="ecs-status-pill ecs-status-pill--' + statusClass + '">' +
          (item.active ? '生效中' : '已过期') + '</span></td>' +
        '<td><button type="button" class="ecs-link-btn ecs-pkg-detail" data-pkg-id="' + escapeHtml(item.id) + '">抵扣明细</button></td>' +
        '</tr>';
    }).join('');
    var activePackages = ECS_OWNED_PACKAGES.filter(function (item) { return item.active; }).length;
    $('ecs-pkg-count').textContent = '共 ' + ECS_OWNED_PACKAGES.length + ' 个，其中 ' + activePackages + ' 个生效中';

    pricingView.addEventListener('click', function (event) {
      var buy = event.target.closest('.ecs-pkg-buy');
      if (buy) {
        toast('已打开' + buy.getAttribute('data-pkg-name') + '购买页（原型演示）');
        return;
      }
      var detail = event.target.closest('.ecs-pkg-detail');
      if (detail) {
        showPricingTab('deduct');
      }
    });

    var pricingTabs = pricingView.querySelectorAll('[data-pricing-tab]');
    var pricingSchemeBtns = pricingView.querySelectorAll('[data-ecs-scheme]');
    var pricingPanel = $('ecs-pricing-panel');
    var usageCol = pricingView.querySelector('.ecs-pricing-col--usage');
    var pkgCol = pricingView.querySelector('.ecs-pricing-col--pkg');
    var pricingScheme = '1';
    var activePricingTab = 'pricing';

    function normalizePricingTab(name) {
      if (pricingScheme === '2') return name === 'pricing' ? 'usage' : name;
      return (name === 'usage' || name === 'packages') ? 'pricing' : name;
    }

    function showPricingTab(name) {
      var next = normalizePricingTab(name);
      activePricingTab = next;
      pricingTabs.forEach(function (tab) {
        var active = tab.getAttribute('data-pricing-tab') === next;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      pricingPanel.hidden = next !== 'pricing' && next !== 'usage' && next !== 'packages';
      usageCol.hidden = pricingScheme === '2' && next === 'packages';
      pkgCol.hidden = pricingScheme === '2' && next === 'usage';
      $('ecs-owned-panel').hidden = next !== 'owned';
      $('ecs-deduct-panel').hidden = next !== 'deduct';
    }

    function applyPricingScheme(scheme) {
      pricingScheme = scheme === '2' ? '2' : '1';
      pricingView.setAttribute('data-pricing-scheme', pricingScheme);
      pricingSchemeBtns.forEach(function (btn) {
        var active = btn.getAttribute('data-ecs-scheme') === pricingScheme;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      pricingTabs.forEach(function (tab) {
        var name = tab.getAttribute('data-pricing-tab');
        var isSplitOnly = name === 'usage' || name === 'packages';
        tab.hidden = pricingScheme === '1' ? isSplitOnly : name === 'pricing';
      });
      showPricingTab(activePricingTab);
    }

    pricingTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        showPricingTab(tab.getAttribute('data-pricing-tab'));
      });
    });
    pricingSchemeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-ecs-scheme');
        if (next === pricingScheme) return;
        applyPricingScheme(next);
        $('ecs-scroll').scrollTop = 0;
      });
    });
    applyPricingScheme('1');

    renderEcsPrices();

    document.querySelectorAll('.menu-link[data-page]').forEach(function (link) {
      link.addEventListener('click', function () { $('ecs-page').hidden = true; });
    });
  }
  initEcs();

  function initTickets() {
    var page = $('ticket-page');
    var scroll = $('ticket-scroll');
    var catalog = $('ticket-catalog');
    var groups = $('ticket-groups');
    var index = $('ticket-index');
    var form = $('ticket-form');
    var records = $('ticket-records');
    var steps = $('ticket-steps');
    var productSearch = $('ticket-product-search');
    var productResult = $('ticket-product-result');
    var productCombobox = $('ticket-product-combobox');
    var productSuggestions = $('ticket-product-suggestions');
    var categories = productColumns().flat();
    var order = ['智能体', 'Serverless', '计算', '数据库', '存储', '大数据', 'AI开发', '媒体云', '数智应用'];
    var productOptions = [];
    var activeSuggestion = -1;
    var suggestionKeyword = '';
    var selectedProduct = '';
    var selectedKeyword = '';

    function appendHighlighted(parent, text, keyword) {
      if (!keyword) {
        parent.appendChild(document.createTextNode(text));
        return;
      }
      var lower = text.toLowerCase();
      var cursor = 0;
      var position = lower.indexOf(keyword, cursor);
      if (position < 0) {
        parent.appendChild(document.createTextNode(text));
        return;
      }
      while (position > -1) {
        if (position > cursor) parent.appendChild(document.createTextNode(text.slice(cursor, position)));
        var mark = document.createElement('mark');
        mark.className = 'ticket-match';
        mark.textContent = text.slice(position, position + keyword.length);
        parent.appendChild(mark);
        cursor = position + keyword.length;
        position = lower.indexOf(keyword, cursor);
      }
      if (cursor < text.length) parent.appendChild(document.createTextNode(text.slice(cursor)));
    }

    function renderProductButton(button, name, keyword) {
      button.textContent = '';
      appendHighlighted(button, name, keyword);
      if (button.dataset.badge) {
        var badge = document.createElement('span');
        badge.className = 'apd-badge apd-badge--' + button.dataset.badge;
        badge.textContent = button.dataset.badge === 'hot' ? 'Hot' : 'New';
        button.appendChild(badge);
      }
    }

    function closeSuggestions() {
      productSuggestions.hidden = true;
      productSearch.setAttribute('aria-expanded', 'false');
      productSearch.removeAttribute('aria-activedescendant');
      activeSuggestion = -1;
    }

    function setActiveSuggestion(next) {
      var options = productSuggestions.querySelectorAll('.ticket-product-option');
      if (!options.length) {
        activeSuggestion = -1;
        return;
      }
      activeSuggestion = (next + options.length) % options.length;
      Array.from(options).forEach(function (option, position) {
        option.classList.toggle('is-active', position === activeSuggestion);
        option.setAttribute('aria-selected', String(position === activeSuggestion));
      });
      productSearch.setAttribute('aria-activedescendant', options[activeSuggestion].id);
      options[activeSuggestion].scrollIntoView({ block: 'nearest' });
    }

    function renderSuggestions(rawQuery) {
      var keyword = rawQuery.trim().toLowerCase();
      suggestionKeyword = keyword;
      var matches = productOptions.filter(function (name) {
        return !keyword || name.toLowerCase().indexOf(keyword) > -1;
      });
      productSuggestions.innerHTML = '';
      activeSuggestion = -1;
      productSearch.removeAttribute('aria-activedescendant');

      if (!matches.length) {
        var empty = document.createElement('div');
        empty.className = 'ticket-product-empty';
        empty.textContent = '未找到相关产品';
        productSuggestions.appendChild(empty);
      } else {
        matches.forEach(function (name, position) {
          var option = document.createElement('button');
          option.type = 'button';
          option.id = 'ticket-product-option-' + position;
          option.className = 'ticket-product-option';
          option.setAttribute('role', 'option');
          option.setAttribute('aria-selected', 'false');
          option.dataset.productLabel = name;
          appendHighlighted(option, name, keyword);
          productSuggestions.appendChild(option);
        });
      }
      productSuggestions.hidden = false;
      productSearch.setAttribute('aria-expanded', 'true');
    }

    function openSuggestions() {
      if (!productSuggestions.hidden) return;
      var browsingSelected = selectedProduct && productSearch.value === selectedProduct;
      renderSuggestions(browsingSelected ? '' : productSearch.value);
    }

    function selectProductOption(productName) {
      var highlight = suggestionKeyword;
      productSearch.value = productName;
      selectedProduct = productName;
      selectedKeyword = highlight;
      closeSuggestions();
      applyProductFilter(productName, highlight);
    }

    function runProductSearch() {
      var rawValue = productSearch.value;
      var keyword = rawValue.trim().toLowerCase();
      var isSelected = selectedProduct && rawValue === selectedProduct;
      var highlight = isSelected ? selectedKeyword : keyword;
      if (!isSelected) {
        selectedProduct = '';
        selectedKeyword = keyword;
      }
      closeSuggestions();
      applyProductFilter(rawValue, highlight);
    }

    function show(view) {
      var history = view === 'history';
      $('ticket-title').textContent = history ? '工单记录' : '提交工单';
      $('ticket-new').classList.toggle('active', !history);
      $('ticket-history').classList.toggle('active', history);
      steps.hidden = history;
      steps.classList.toggle('filling', view === 'form');
      $('ticket-product-filter').hidden = view !== 'catalog';
      catalog.hidden = view !== 'catalog';
      form.hidden = view !== 'form';
      records.hidden = !history;
      $('ticket-guide').hidden = true;
      if (view !== 'catalog') closeSuggestions();
      scroll.scrollTop = 0;
      if (!catalog.hidden) highlight(0);
    }

    function highlight(selected) {
      Array.from(index.children).forEach(function (button, position) {
        button.classList.toggle('active', position === selected);
      });
    }

    var sections = [];
    var seenProducts = {};
    order.forEach(function (title, position) {
      var category = categories.find(function (group) { return group.title === title; });
      var section = document.createElement('section');
      section.innerHTML = '<h2>' + title + '</h2><div class="ticket-grid"></div>';
      category.items.forEach(function (item) {
        if (['云短信 SMS', '域名管理 DNS', '证书管理 SSL'].includes(item.name)) return;
        var name = item.name === '文件系统 PoleFS' ? '文件存储 CEPHFS' : item.name;
        var button = document.createElement('button');
        button.dataset.productName = name.toLowerCase();
        button.dataset.productLabel = name;
        if (item.badge) button.dataset.badge = item.badge;
        renderProductButton(button, name, '');
        if (!seenProducts[name]) {
          seenProducts[name] = true;
          productOptions.push(name);
        }
        button.addEventListener('click', function () {
          $('ticket-product').textContent = name;
          show('form');
          form.elements.subject.focus();
        });
        section.lastElementChild.appendChild(button);
      });
      groups.appendChild(section);
      sections.push({ title: title, section: section, buttons: Array.from(section.querySelectorAll('.ticket-grid button')) });
      var link = document.createElement('button');
      link.textContent = title;
      link.addEventListener('click', function () {
        section.scrollIntoView({ block: 'start' });
        highlight(position);
      });
      index.appendChild(link);
    });

    function applyProductFilter(filterTerm, highlightTerm) {
      var rawFilter = typeof filterTerm === 'string' ? filterTerm : productSearch.value;
      var rawHighlight = typeof highlightTerm === 'string' ? highlightTerm : rawFilter;
      var query = rawFilter.trim().toLowerCase();
      var highlightQuery = rawHighlight.trim().toLowerCase();
      var matched = 0;
      sections.forEach(function (entry, position) {
        var sectionMatched = 0;
        entry.buttons.forEach(function (button) {
          var isMatch = !query || button.dataset.productName.indexOf(query) > -1;
          button.hidden = !isMatch;
          renderProductButton(button, button.dataset.productLabel, highlightQuery);
          if (isMatch) sectionMatched++;
        });
        entry.section.hidden = !sectionMatched;
        index.children[position].hidden = !sectionMatched;
        matched += sectionMatched;
      });
      productResult.hidden = !query;
      productResult.textContent = query ? (matched ? '找到 ' + matched + ' 个相关产品' : '未找到相关产品') : '';
      var firstVisible = sections.findIndex(function (entry) { return !entry.section.hidden; });
      highlight(firstVisible < 0 ? 0 : firstVisible);
    }

    productSearch.addEventListener('input', function () {
      selectedProduct = '';
      selectedKeyword = '';
      renderSuggestions(productSearch.value);
      if (!productSearch.value.trim()) applyProductFilter('', '');
    });
    productSearch.addEventListener('focus', function () {
      openSuggestions();
    });
    productSearch.addEventListener('click', function () {
      openSuggestions();
    });
    productSearch.addEventListener('keydown', function (event) {
      if (event.isComposing || event.keyCode === 229) return;
      var options = productSuggestions.querySelectorAll('.ticket-product-option');
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (productSuggestions.hidden) {
          openSuggestions();
          options = productSuggestions.querySelectorAll('.ticket-product-option');
        }
        if (options.length) {
          setActiveSuggestion(activeSuggestion + (event.key === 'ArrowDown' ? 1 : -1));
        }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (!productSuggestions.hidden && activeSuggestion > -1 && options[activeSuggestion]) {
          selectProductOption(options[activeSuggestion].dataset.productLabel);
        } else {
          runProductSearch();
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closeSuggestions();
      } else if (event.key === 'Tab') {
        closeSuggestions();
      }
    });
    productSuggestions.addEventListener('click', function (event) {
      var option = event.target.closest('.ticket-product-option');
      if (!option) return;
      selectProductOption(option.dataset.productLabel);
    });
    $('ticket-product-search-btn').addEventListener('click', function () {
      runProductSearch();
    });
    document.addEventListener('click', function (event) {
      if (!productCombobox.contains(event.target)) closeSuggestions();
    });
    steps.querySelector('[data-ticket-step="catalog"]').addEventListener('click', function () { show('catalog'); });
    steps.querySelector('[data-ticket-step="form"]').addEventListener('click', function () {
      if ($('ticket-product').textContent) show('form');
      else toast('请先选择产品');
    });

    scroll.addEventListener('scroll', function () {
      if (catalog.hidden || page.hidden) return;
      var top = scroll.getBoundingClientRect().top + 20;
      var current = 0;
      Array.from(groups.children).forEach(function (section, position) {
        if (section.getBoundingClientRect().top <= top) current = position;
      });
      if (scroll.scrollTop + scroll.clientHeight < scroll.scrollHeight - 1) highlight(current);
    });

    document.querySelectorAll('a[href="#ticket-page"]').forEach(function (entry) {
      entry.addEventListener('click', function (event) {
        event.preventDefault();
        if (!$('dashboard-page').hidden) document.querySelector('.nav-btn:not(.rg-switch-btn)').click();
        hidePages('profile-page', 'org-page', 'agent-wb-page', 'ecs-page');
        page.hidden = false;
        show('catalog');
      });
    });
    document.querySelectorAll('.menu-link[data-page]').forEach(function (link) {
      link.addEventListener('click', function () { page.hidden = true; });
    });
    page.querySelector('.sidebar-collapse').addEventListener('click', function () {
      this.setAttribute('aria-expanded', String(!page.classList.toggle('collapsed')));
    });
    $('ticket-help').addEventListener('click', function () {
      $('ticket-guide').hidden = !$('ticket-guide').hidden;
      scroll.scrollTop = 0;
    });
    $('ticket-new').addEventListener('click', function () { show('catalog'); });
    $('ticket-back').addEventListener('click', function () { show('catalog'); });
    $('ticket-history').addEventListener('click', function () { show('history'); });
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var subject = form.elements.subject.value.trim();
      var description = form.elements.description.value.trim();
      if (!subject || !description) { toast('请填写工单标题和问题描述'); return; }
      var record = document.createElement('article');
      record.innerHTML = '<strong></strong><p></p>';
      record.firstChild.textContent = $('ticket-product').textContent + ' · ' + subject;
      record.lastChild.textContent = description;
      records.querySelector(':scope > p').hidden = true;
      records.prepend(record);
      form.reset();
      show('history');
      toast('工单已提交（演示）');
    });
  }
  initTickets();

  /* ==========================================================
     从费用页等外部入口打开控制台内已有页面：
     ?open=dashboard | profile | org | ticket | rg-switch | logout
     ========================================================== */
  function initOpenRoute() {
    var params = new URLSearchParams(window.location.search || '');
    var target = params.get('open');
    if (!target) return;

    if (target === 'dashboard') {
      var dashPage = $('dashboard-page');
      if (dashPage && dashPage.hidden) {
        var navBtns = document.querySelectorAll('.nav-btn');
        for (var i = 0; i < navBtns.length; i++) {
          if (navBtns[i].textContent.indexOf('工作台总览') > -1) {
            navBtns[i].click();
            break;
          }
        }
      }
      return;
    }

    if (target === 'ecs-pricing') {
      $('ecs-page').hidden = false;
      var pricingEntry = document.querySelector('#ecs-menu [data-ecs-view="pricing"]');
      if (pricingEntry) pricingEntry.click();
      return;
    }

    if (['settlementunit', 'resourcegroup', 'resource', 'permission', 'secret', 'audit', 'quota'].indexOf(target) > -1) {
      navigateAccessPage(target);
      return;
    }

    if (target === 'profile') {
      var profileTab = params.get('tab') || 'account';
      if (profileApi.open) profileApi.open(profileTab);
      var msgType = params.get('type');
      if (profileTab === 'message' && (msgType === 'todo' || msgType === 'notice')) {
        msgPage.setType(msgType);
      }
      return;
    }

    if (target === 'org') {
      var orgEntry = $('ud-org');
      if (orgEntry) orgEntry.click();
      var orgTab = params.get('tab');
      if (orgTab) {
        var tabEntry = null;
        document.querySelectorAll('#org-page [data-org-tab]').forEach(function (el) {
          if (el.getAttribute('data-org-tab') === orgTab) tabEntry = el;
        });
        if (tabEntry) tabEntry.click();
      }
      return;
    }

    if (target === 'ticket') {
      var ticketEntry = $('ticket-entry');
      if (ticketEntry) ticketEntry.click();
      return;
    }

    if (target === 'rg-switch') {
      var rgEntry = $('rg-switch-btn');
      if (rgEntry) rgEntry.click();
      return;
    }

    if (target === 'logout') {
      var logoutEntry = $('ud-logout');
      if (logoutEntry) logoutEntry.click();
    }
  }
  initOpenRoute();

})();
