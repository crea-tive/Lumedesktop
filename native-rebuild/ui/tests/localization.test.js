import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { setLanguage, getLanguage } from "../localization.js";
import { initialState, searchCatalog } from "../state.js";
import * as catalogData from "../catalog.js";
import * as pages from "../pages.js";
import { back } from "../dom.js";
import { clockPage, syncClockControls } from "../clock.js";
import { calendarPage, calendarStatus, calendarNotice, syncCalendarControls } from "../calendar.js";
import { performancePage, performanceStatus, performanceNotice, syncPerformanceControls } from "../performance.js";
import { almanacPage, almanacStatus, almanacNotice, syncAlmanacControls } from "../almanac.js";
import { weatherPage, weatherStatus, weatherNotice, weatherCities, syncWeatherControls } from "../weather.js";
import { organizerPage, organizerStatus, organizerNotice, syncOrganizerControls } from "../organizer.js";
import { desktopIconsPage, desktopIconsStatus, desktopIconsNotice, syncDesktopIconsControls } from "../desktop-icons.js";
import { taskbarPage, taskbarStatus, syncTaskbarControls } from "../taskbar.js";
import { minimizePage, minimizeStatus, syncMinimizeControls } from "../minimize.js";
import { validHostMessage } from "../bridge.js";

afterEach(() => setLanguage("zh-CN"));

const componentPages = {
  clock: clockPage, calendar: calendarPage, performance: performancePage,
  almanac: almanacPage, weather: weatherPage, organizer: organizerPage,
  icons: desktopIconsPage, taskbar: taskbarPage, minimize: minimizePage,
};
const componentSync = {
  clock: syncClockControls, calendar: syncCalendarControls, performance: syncPerformanceControls,
  almanac: syncAlmanacControls, weather: syncWeatherControls, organizer: syncOrganizerControls,
  icons: syncDesktopIconsControls, taskbar: syncTaskbarControls, minimize: syncMinimizeControls,
};
const componentTitles = {
  clock: ["时间", "Clock"], calendar: ["日历", "Calendar"], performance: ["性能", "Performance"],
  almanac: ["黄历", "Almanac"], weather: ["天气", "Weather"], organizer: ["图标收纳", "Icon organizer"],
  icons: ["图标隐藏", "Icon hiding"], taskbar: ["任务栏美化", "Taskbar appearance"],
  minimize: ["macOS 最小化动画", "macOS minimize animation"],
};
// Optional DOM coverage uses the same existing development dependency as other UI tests.
const jsdomPath = process.env.LUME_JSDOM_PATH || process.env.LUME_JSDOM;

function renderCases(state = initialState()) {
  const cases = {
    home: () => pages.home(state),
    toolbar: () => pages.toolbar("home", "天气 & <图标>"),
    catalog: () => pages.catalog(state, false),
    widgets: () => pages.catalog(state, true),
    search: () => pages.search({ ...state, query: "天气" }),
  };
  for (const [key, page] of Object.entries(componentPages)) {
    for (const tab of ["settings", "details"]) cases[`${key}-${tab}`] = () => page(state, tab);
  }
  return cases;
}

// 中文渲染基线：内页移除重复主开关，音乐卡片接通开关，图标卡片文案与默认值同步当前要求。
const chineseBaseline = {
  "home": "b76d8c4c0d86f57531540a48337d85d97bd358b8d4dc3ff0d71f4437e843d6ad",
  "toolbar": "9fb520d3c34d2a96479ad49cd5bb847dcd18d576602b054f6f5fd3cdf7bdf150",
  "catalog": "0ec1434421f88f970eb89b9cf1a5d5669451119e77cf05e78e004883f6e545af",
  "widgets": "459737b8317f4139cc25a88f8119ec7b52441b2a3913f911b3ae8bb3323d19a9",
  "search": "22767f603f60a1ce09c5455b2c7bb9fcdb22c0e892353bdafa3c9be895196efc",
  "clock-settings": "e3da53612371f54b70c418a1c1aad2b2ac953b99067e4bfd92fdd361ffb6fff9",
  "clock-details": "9769e9f541c1228eb95606231656b15c4025f257390778fe150f165d7908a282",
  "calendar-settings": "2dea0a1cdc2d1dc30dba538a681c76f76e04d0869ee667b513f854ed7c984440",
  "calendar-details": "72b4597a984e2d5245fd9b9ed716bf54e7df7307b2d37f82824642ab94f48d8a",
  "performance-settings": "cbeb8046fa2c52469602d55d0ffc78a610ecebf6f8cdca82269d09baa581fa2b",
  "performance-details": "69bdf00a089e90cc9227808add0435e383a9e90a141269147c33b1c9b5ba3d89",
  "almanac-settings": "4a6b1cf359e587cb05673a810ac5ed690689d1955f2c5fd919f20961aaab32ff",
  "almanac-details": "ec370937ceb9ebb55af2ee3eb559cbd448d82a2cd92e62a826c0fdfaad73ed2f",
  "weather-settings": "851e541f336e8aa8487e267ca78a59dc8d6976a289d356b70a26689a3f3d293c",
  "weather-details": "25b48fecab168daf096f69739b280b9fb1dccb4b0d30734955f6393a09aa5626",
  "organizer-settings": "57fadb75ee245e9b545c1dd0aace037d4211262e010f9df79f840e42336f3063",
  "organizer-details": "6a2fd0cc9907077f8e2e9259059d868aa3b576298fce267062bbd13a34245d8d",
  "icons-settings": "9543a2147c654c98eaccc80820873602b8d130acb2fc3100c66912cc2fdc8341",
  "icons-details": "68592b1869d5e61a94e83fe0f7663ec72c1b698348aad6a5dad55722d30952db",
  "taskbar-settings": "6ee691626f52b6b9dbeb8ae517d71ceb58d376953414f0e4a453a5a7c5e43ede",
  "taskbar-details": "5774927f7d0199bb809fcdc444b0a451ad73e577e19ad6218c169169e25afa55",
  "minimize-settings": "0d95992f516ee141a7e4c971053331bcdb6f69acc5c6749a5344148844376586",
  "minimize-details": "1fadc9bc301427a8eea370e64ff4bb579a57196d785fa121977e4c3f4f901eaf",
};

function selectors(html) {
  return html.match(/\b(?:class|id|data-[\w-]+|role|style|value|min|max|step|aria-(?:checked|selected|current|expanded|controls))="[^"]*"/g);
}

test("localization exposes Simplified, Traditional, and English UI text", async () => {
  assert.ok(existsSync(new URL("../localization.js", import.meta.url)), "localization module exists");
  const { setLanguage, getLanguage, t } = await import("../localization.js");
  assert.equal(getLanguage(), "zh-CN");
  assert.equal(t("设置", "Settings"), "设置");
  assert.equal(setLanguage("en"), "en");
  assert.equal(getLanguage(), "en");
  assert.equal(t("设置", "Settings"), "Settings");
  assert.equal(t("用户原文"), "用户原文");
  assert.equal(setLanguage("zh-TW"), "zh-TW");
  assert.equal(t("设置", "Settings"), "設置");
  assert.equal(t("开机启动"), "開機啟動");
  for (const language of ["en-US", "zh", "", null, undefined, {}, "__proto__"]) {
    assert.equal(setLanguage(language), "zh-CN");
    assert.equal(getLanguage(), "zh-CN");
  }
  setLanguage("en");
  assert.equal(setLanguage("zh-CN"), "zh-CN");
  assert.equal(t("设置", "Settings"), "设置");
});

test("默认中文渲染与已确认的页面快照逐字节一致", () => {
  assert.equal(getLanguage(), "zh-CN");
  for (const [name, render] of Object.entries(renderCases())) {
    assert.equal(createHash("sha256").update(render()).digest("hex"), chineseBaseline[name], name);
  }
});

test("English navigation and search keep their original selectors", () => {
  const chinese = pages.toolbar("home", "我的壁纸");
  setLanguage("en");
  const html = pages.toolbar("home", "我的壁纸");
  for (const label of ["Home", "Desktop styles", "Clear search"]) assert.ok(html.includes(label), label);
  assert.match(html, /placeholder="Search desktop styles and mods"/);
  assert.match(html, /value="我的壁纸"/);
  assert.deepEqual(selectors(html), selectors(chinese));
  assert.match(back(), /aria-label="Back"/);
});

test("catalog localizes only known module display fields and never mutates Chinese search data", () => {
  const raw = structuredClone([catalogData.modules, catalogData.widgets]);
  setLanguage("en");
  assert.equal(typeof catalogData.localizedItem, "function");
  const item = catalogData.widgets.find(entry => entry.id === "weather");
  const display = catalogData.localizedItem(item);
  assert.equal(display.id, "weather");
  assert.equal(display.title, "Weather");
  assert.notEqual(display.description, item.description);
  assert.equal(searchCatalog(catalogData.widgets, "天气")[0], item);
  assert.equal(searchCatalog(catalogData.widgets, "Weather").length, 0, "search data is intentionally unchanged");
  const userItem = { id: "weather", title: "天气", description: "用户的天气收藏" };
  assert.equal(catalogData.localizedItem(userItem), userItem);
  assert.deepEqual([catalogData.modules, catalogData.widgets], raw);
  const html = pages.catalog(initialState(), false) + pages.catalog(initialState(), true);
  for (const label of ["Taskbar appearance", "Icon hiding", "Desktop widgets",
    "Clock", "Calendar", "Weather", "Almanac", "Performance", "Icon organizer"]) assert.ok(html.includes(label), label);
  // The minimize animation is temporarily hidden from the catalog.
  assert.ok(!html.includes("macOS minimize animation"), "minimize animation hidden");
  assert.match(pages.search({ ...initialState(), query: "天气" }), />Weather<\/h3>/);
});

test("every component settings and details page resolves translations at render time", () => {
  const state = initialState();
  const keywords = {
    clock: ["Clock style", "Style 2"],
    calendar: ["Calendar style", "Style 1", "Style 8", "Accent color", "Highlight intensity"],
    performance: ["Performance", "Material", "Liquid glass", "Frosted glass"],
    almanac: ["Almanac", "Material"],
    weather: ["Weather", "Material"],
    organizer: ["Icon organizer", "Material", "Icon size"],
    icons: ["Auto-hide idle desktop icons", "Auto-hide delay", "Restore icons on any input"],
    taskbar: ["Taskbar transparency", "Automatically hide taskbar"],
    minimize: ["Animation duration (ms)", "Animation style", "Modern", "Classic"],
  };
  for (const [key, page] of Object.entries(componentPages)) {
    const chinese = page(state);
    setLanguage("en");
    const html = page(state);
    assert.doesNotMatch(html,/>Enable widget<|>Enable feature</, `${key} 不再显示内部主开关文案`);
    for (const label of [...keywords[key], "Settings", "Details", "Restore defaults"]) assert.ok(html.includes(label), `${key}: ${label}`);
    assert.deepEqual(selectors(html), selectors(chinese), key);
    // "新增" is the native organizer default collection title persisted by
    // core/organizer/desktop_organization.cpp (NewEntriesTitle), not UI copy.
    assert.doesNotMatch(page(state, "details").replaceAll("新增", ""), /[\u3400-\u9fff]/u, `${key}: English details`);
    setLanguage("zh-CN");
    assert.equal(page(state), chinese, key);
  }
});

test("known component status and recovery messages translate at the point of use", () => {
  setLanguage("en");
  for (const [scope, status, notice] of [
    ["calendar", calendarStatus, calendarNotice], ["performance", performanceStatus, performanceNotice],
    ["almanac", almanacStatus, almanacNotice], ["weather", weatherStatus, weatherNotice],
    ["organizer", organizerStatus, organizerNotice], ["icons", desktopIconsStatus, desktopIconsNotice],
  ]) {
    for (const value of ["loading", "saving", "unavailable", "error"]) {
      const state = { ...initialState(), [`${scope}Status`]: value, [`${scope}Error`]: value === "error" ? "runtime" : "" };
      if(value==='saving')assert.equal(status(state),'',`${scope}: saving has no notification`);
      else assert.ok(status(state), `${scope}: ${value}`);
      assert.doesNotMatch(status(state), /[\u3400-\u9fff]/u, `${scope}: ${value}`);
    }
    const saved = { ...initialState(), [`${scope}Status`]: "saved" };
    assert.match(notice(saved, { previousStatus: "saving" }), scope==='organizer'?/organizer closed/i:/applied and saved/i);
    assert.equal(notice(saved, { previousStatus: "saving", hasInlineStatus: true }), null);
  }
  assert.doesNotMatch(taskbarStatus({ ...initialState(), taskbarStatus: "error", taskbarError: "core-start" }), /[\u3400-\u9fff]/u);
  const state = initialState();
  state.minimizeStatus = "error";
  state.minimizeError = "missing-host";
  state.minimize.systemError = 2;
  assert.match(minimizeStatus(state), /system error: 2/i);
});

test("language round trips restore every captured page and leave user data untouched", () => {
  const state = initialState();
  state.weather.city = "shanghai";
  state.organizer.title = "我的收藏";
  const before = structuredClone(state), cities = structuredClone(weatherCities);
  for (const [name, render] of Object.entries(renderCases(state))) {
    const chinese = render();
    setLanguage("en");
    assert.notEqual(render(), chinese, name);
    setLanguage("zh-CN");
    assert.equal(render(), chinese, name);
  }
  setLanguage("en");
  assert.doesNotMatch(weatherPage(state), /weather-city/);
  assert.deepEqual(weatherCities, cities);
  assert.deepEqual(state, before);
});

test("partial clock updates use the active language", () => {
  const state = initialState();
  const span = {};
  const trigger = {
    querySelector: () => span,
    nextElementSibling: { querySelectorAll: () => [] },
    setAttribute() {},
    tagName: "BUTTON",
    ownerDocument: { activeElement: null },
  };
  const clockRoot = {
    querySelectorAll: () => [],
    querySelector: selector => selector === "#clock-style" ? trigger : null,
  };
  setLanguage("en");
  state.clock.style = "mond";
  syncClockControls(clockRoot, state);
  assert.equal(span.textContent, "Style 2");
  setLanguage("zh-CN");
  syncClockControls(clockRoot, state);
  assert.equal(span.textContent, "样式二");
});

test("all defined component error codes and recovered settings stay reversible", () => {
  const cases = [
    ["calendar", calendarStatus, ["invalid", "runtime", "save", "rollback", "load"]],
    ["performance", performanceStatus, ["runtime", "save", "rollback"]],
    ["almanac", almanacStatus, ["runtime", "save", "rollback"]],
    ["weather", weatherStatus, ["runtime", "save", "rollback"]],
    ["organizer", organizerStatus, ["runtime", "save", "rollback", "editor", "open", "invalid", "target", "limit"]],
    ["icons", desktopIconsStatus, ["runtime", "input-busy", "visibility", "save", "rollback"]],
    ["taskbar", taskbarStatus, ["load", "save", "busy", "unsupported", "missing-payload", "payload-integrity",
      "conflict", "discover", "read-appearance", "apply-appearance", "read-auto-hide", "apply-auto-hide",
      "core-start", "core-exited", "core-stop", "cancelled", "recovery", "watch", "system-effects-disabled", "runtime", "framework-install", "core-access-denied",
      "core-restart-required", "core-attach-timeout", "core-effect-unconfirmed", "core-failure"]],
    ["minimize", minimizeStatus, ["save", "rollback", "invalid-settings", "missing-host", "already-running",
      "ipc", "host-start", "hook-install", "stop-timeout", "host-exited", "unsupported-architecture", "runtime"]],
  ];
  for (const [scope, status, errors] of cases) {
    for (const error of errors) {
      const state = { ...initialState(), [`${scope}Status`]: "error", [`${scope}Error`]: error };
      const chinese = status(state);
      setLanguage("en");
      assert.ok(status(state), `${scope}: ${error}`);
      assert.doesNotMatch(status(state), /[\u3400-\u9fff]/u, `${scope}: ${error}`);
      assert.doesNotMatch(status(state), /applied and saved/i, `${scope}: no false success`);
      setLanguage("zh-CN");
      assert.equal(status(state), chinese, `${scope}: ${error}`);
    }
  }
  for (const [scope, status] of cases.filter(([scope]) => scope !== "taskbar")) {
    const state = { ...initialState(), [`${scope}Status`]: "recovered",
      [`${scope}LoadStatus`]: scope === "calendar" ? "recovered-backup" : "recovered" };
    setLanguage("en");
    assert.match(status(state), /restored from backup/i, scope);
    setLanguage("zh-CN");
    assert.match(status(state), /备份/, scope);
  }
});

test("running component DOM retains language through pending, error and confirmed updates", {
  skip: !jsdomPath,
}, () => {
  const { JSDOM } = createRequire(import.meta.url)(jsdomPath);
  const dom = new JSDOM("<main></main>", { url: "https://lume.local/", pretendToBeVisual: true });
  const root = dom.window.document.querySelector("main");
  try {
    for (const [scope, page] of Object.entries(componentPages)) {
      const state = initialState(), sync = componentSync[scope];
      state[scope].enabled = true;
      state[scope].running = true;
      state.clock.style = "mond";
      state.calendar.theme = "split";
      state.weather.city = "shanghai";
      const statusKey = scope === "clock" ? "status" : `${scope}Status`;
      const errorKey = scope === "clock" ? "error" : `${scope}Error`;
      const toggleSelector = `[data-action="${scope === "clock" ? "toggle" : `${scope}-toggle`}"]`;
      for (const language of ["en", "zh-CN", "en", "zh-CN"]) {
        const english = language === "en";
        state[statusKey] = "saving";
        state[errorKey] = "";
        const pendingState = structuredClone(state);
        setLanguage(language);
        root.innerHTML = page(state) + pages.card({ id: scope, title: componentTitles[scope][Number(english)], toggle: true }, state);
        const surface = root.firstElementChild, toggle = root.querySelector(`.Card ${toggleSelector}`);
        const reset = surface.querySelector(`[data-action="${scope === "clock" ? "reset" : `${scope}-reset`}"]`);
        assert.equal(surface.querySelector(toggleSelector), null, `${scope} 内页没有主开关`);
        assert.equal(root.querySelector(".settings").getAttribute("aria-label"), componentTitles[scope][Number(english)], scope);
        assert.equal(toggle.getAttribute("aria-checked"), "true", scope);
        assert.equal(toggle.disabled, true, scope);
        assert.equal(reset.disabled, true, `${scope} 保存期间重置不可用`);
        sync(root, state);
        assert.deepEqual(state, pendingState, `${scope}: language does not change pending/native state`);
        assert.equal(root.querySelector('.status').textContent,'',`${scope}: saving is silent`);
        assert.equal(root.querySelector('.status').hidden,true,`${scope}: no saving status occupies the footer`);

        state[statusKey] = "error";
        state[errorKey] = "runtime";
        sync(root, state);
        const status = root.querySelector(".status");
        assert.equal(status.getAttribute("role"), "alert", scope);
        assert.equal(status.hidden, false, scope);
        assert.ok(status.textContent, scope);
        if (english) assert.doesNotMatch(status.textContent, /[\u3400-\u9fff]/u, scope);
        else assert.match(status.textContent, /[\u3400-\u9fff]/u, scope);
        assert.equal(toggle.disabled, false, scope);
        assert.equal(reset.disabled, false, `${scope} 错误后恢复重置`);

        state[statusKey] = scope === "taskbar" ? "applied" : "saved";
        state[errorKey] = "";
        const confirmedState = structuredClone(state);
        sync(root, state);
        assert.equal(root.firstElementChild, surface, `${scope}: snapshots do not replace the page`);
        assert.equal(root.querySelector(toggleSelector), toggle, `${scope}: snapshots retain controls`);
        assert.equal(toggle.getAttribute("aria-checked"), "true", scope);
        assert.equal(toggle.disabled, false, scope);
        assert.equal(surface.querySelector('[data-action$="reset"]'), reset, `${scope} 保留内页控件节点`);
        assert.equal(reset.disabled, false, `${scope} 确认后重置可用`);
        assert.deepEqual(state, confirmedState, scope);
        for (const control of root.querySelectorAll('[role="combobox"]')) {
          const selected = control.nextElementSibling.querySelector('[aria-selected="true"]');
          assert.ok(selected, `${scope}: selected option is retained`);
          assert.equal(control.querySelector("span").textContent,
            selected.firstChild.textContent, `${scope}: trigger and menu keep the same language`);
        }
        if (scope === "weather") assert.equal(root.querySelector("#weather-city"), null);
        if (scope === "clock") assert.equal(root.querySelector("#clock-style span").textContent, english ? "Style 2" : "样式二");
        if (scope === "calendar") assert.equal(root.querySelector("#calendar-theme span").textContent, english ? "Spacious" : "舒展");
        if (scope === "minimize") assert.equal(root.querySelector("#minimize-engine span").textContent, english ? "Modern" : "现代样式");
        const material = root.querySelector(`#${scope}-material span`);
        if (material) assert.equal(material.textContent, state[scope].material === "frosted-glass"
          ? english ? "Frosted glass" : "磨砂玻璃" : english ? "Liquid glass" : "液态玻璃", scope);
      }
    }
  } finally {
    dom.window.close();
  }
});

test("real app language callbacks rerender every component and roll back failed saves", {
  skip: !jsdomPath,
}, async () => {
  const { JSDOM, VirtualConsole } = createRequire(import.meta.url)(jsdomPath);
  const { installStartupBrowserApis } = await import("./startup-dom.mjs");
  const failures = [], virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", error => failures.push(error.message));
  const dom = new JSDOM('<div id="app"><header id="titlebar"></header><main id="content"></main><div id="notice" hidden></div></div>',
    { url: "https://lume.local/", pretendToBeVisual: true, virtualConsole });
  const originalGlobals = Object.fromEntries(["window", "document", "matchMedia"].map(key =>
    [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.matchMedia = () => ({ matches: true });
  const { document, Event } = dom.window;
  const finishStartup = installStartupBrowserApis(dom.window);
  const listeners = new Set(), commands = [];
  let revision = 1;
  const snapshot = (language = "zh-CN", error = "") => ({
    version: 1, type: "app-settings-state", revision: revision++, language,
    balancedMode: true, autostart: false, busy: false, error,
    update: { status: "idle", version: "", progress: 0 },
  });
  const receive = message => listeners.forEach(listener => listener({ data: message }));
  dom.window.chrome = { webview: {
    addEventListener(_, listener) { listeners.add(listener); },
    removeEventListener(_, listener) { listeners.delete(listener); },
    postMessage(command) {
      commands.push(command);
      if (command === "v1|ready") queueMicrotask(() => receive(snapshot()));
    },
  } };
  const find = selector => {
    const element = document.querySelector(selector);
    assert.ok(element, selector);
    return element;
  };
  try {
    await import("../app.js");
    await finishStartup(commands, true);
    await Promise.resolve();
    for (const scope of Object.keys(componentPages)) {
      receive({ version: 1, type: "navigate", page: scope });
      for (const language of ["en", "zh-CN"]) {
        receive(snapshot(language));
        assert.equal(getLanguage(), language, scope);
        assert.equal(document.documentElement.lang, language, scope);
        assert.equal(find(".settings").getAttribute("aria-label"), componentTitles[scope][Number(language === "en")], scope);
        assert.equal(find(".settings").dataset.settingsScope, scope, "language keeps the current component route");
      }
    }
    receive({ version: 1, type: "navigate", page: "clock" });
    find("[data-titlebar-settings]").click();
    const settingsRoot = find(".application-settings"), languageControl = find('[data-setting="language"]');
    const changeLanguage = language => {
      languageControl.value = language;
      languageControl.dispatchEvent(new Event("change", { bubbles: true }));
    };
    changeLanguage("en");
    assert.equal(getLanguage(), "en", "pending selection immediately sets the display language");
    assert.equal(find(".application-settings"), settingsRoot, "settings handles its own DOM without app remounting");
    receive(snapshot("zh-CN", "preferences-save"));
    assert.equal(getLanguage(), "zh-CN", "failed save rolls all page translations back");
    assert.equal(languageControl.value, "zh-CN");
    changeLanguage("en");
    receive(snapshot("en"));
    find("[data-settings-back]").click();
    assert.equal(find(".settings").getAttribute("aria-label"), "Clock", "return renders the retained component in English");
    receive({ version: 1, type: "settings", saved: false, error: "runtime",
      clock: { enabled: true, style: "mond", running: false, scale: 100, x: 10, y: 20,
        alpha: 255, color: 0xffffff, locked: false, customColor: false } });
    assert.match(find('[data-settings-scope="clock"] .status').textContent, /Could not start the desktop clock/);
    assert.equal(find("#clock-style span").textContent, "Style 2");
    receive(snapshot("zh-CN"));
    assert.equal(find(".settings").getAttribute("aria-label"), "时间");
    assert.match(find('[data-settings-scope="clock"] .status').textContent, /桌面时钟启动失败/);
    assert.equal(find("#clock-style span").textContent, "样式二");
    assert.deepEqual(commands.filter(command => typeof command === "string" && command !== "v1|performance|resource-snapshot" &&
      /^v1\|(clock|calendar|performance|almanac|weather|organizer|icons|taskbar|minimize)\|/.test(command)), [],
    "switching language never sends component settings or restart commands");
    assert.deepEqual(failures, []);
  } finally {
    dom.window.dispatchEvent(new Event("beforeunload"));
    dom.window.close();
    for (const [key, descriptor] of Object.entries(originalGlobals)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

let feedbackAppId = 0;
const flushFeedback = async () => {
  for (let index = 0; index < 8; index++) await Promise.resolve();
};

async function withFeedbackApp(exercise, { startupFailure = false } = {}) {
  setLanguage("zh-CN");
  const { JSDOM, VirtualConsole } = createRequire(import.meta.url)(jsdomPath);
  const { installStartupBrowserApis } = await import("./startup-dom.mjs");
  const failures = [], virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", error => failures.push(error.message));
  const dom = new JSDOM('<div id="app"><header id="titlebar"></header><main id="content"></main><div id="notice" hidden></div></div>',
    { url: "https://lume.local/", pretendToBeVisual: true, virtualConsole });
  const originals = Object.fromEntries(["window", "document", "matchMedia"].map(key =>
    [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.matchMedia = () => ({ matches: true });
  const { document, Event } = dom.window;
  const finishStartup = installStartupBrowserApis(dom.window);
  let rejectFonts, offline = false, revision = 1;
  if (startupFailure) document.fonts.ready = new Promise((_, reject) => { rejectFonts = reject; });
  dom.window.HTMLMediaElement.prototype.pause = function () {};
  dom.window.HTMLMediaElement.prototype.load = function () {};
  dom.window.HTMLMediaElement.prototype.play = () => Promise.reject(Error("test decode failure"));
  // jsdom has no layout engine; geometry is covered by the real-browser suite.
  dom.window.Range.prototype.getBoundingClientRect = () => ({ width: 160 });
  const listeners = new Set(), commands = [];
  const receive = message => {
    assert.equal(validHostMessage(message), true, `valid test snapshot: ${message.type}`);
    listeners.forEach(listener => listener({ data: message }));
  };
  const language = value => receive({
    version: 1, type: "app-settings-state", revision: revision++, language: value,
    balancedMode: true, autostart: false, busy: false, error: "",
    update: { status: "idle", version: "", progress: 0 },
  });
  dom.window.chrome = { webview: {
    addEventListener(_, listener) { listeners.add(listener); },
    removeEventListener(_, listener) { listeners.delete(listener); },
    postMessage(command) {
      if (offline) throw Error("host disconnected");
      commands.push(command);
      if (command === "v1|ready") queueMicrotask(() => language("zh-CN"));
    },
  } };
  const find = selector => {
    assert.deepEqual(failures, [], "page handlers must not throw before checking their rendered feedback");
    const element = document.querySelector(selector);
    assert.ok(element, selector);
    return element;
  };
  try {
    await import(`../app.js?localization-feedback=${feedbackAppId++}`);
    if (!startupFailure) await finishStartup(commands, true);
    await exercise({
      document, Event, receive, commands, find, language,
      offline: value => { offline = value; },
      failStartup: async () => { rejectFonts(Error("missing local resource")); await flushFeedback(); },
    });
    assert.deepEqual(failures, []);
  } finally {
    dom.window.dispatchEvent(new Event("beforeunload"));
    dom.window.close();
    for (const [key, descriptor] of Object.entries(originals)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

test("real app fixed feedback and unavailable module titles switch languages without changing actions", {
  skip: !jsdomPath,
}, async () => {
  await withFeedbackApp(async ({ Event, receive, commands, find, language, offline }) => {
    const notice = expected => {
      assert.equal(find("#notice").hidden, false, `visible notice: ${expected}; rendered=${find("#notice").textContent}; commands=${JSON.stringify(commands.slice(-4))}`);
      assert.equal(find("#notice").textContent, expected);
    };
    const navigate = page => receive({ version: 1, type: "navigate", page });
    const clock = (error = "", saved = !error) => receive({
      version: 1, type: "settings", clock: { ...initialState().clock }, error, saved,
    });
    find('[data-view="desktopBeauty"]').click();
    find('[data-open="widgets"]').click();
    const unknown = find('[data-open="clock"]');
    unknown.dataset.open = "unknown-module";
    unknown.click();
    for (const value of ["en", "zh-CN"]) {
      language(value);
      assert.equal(find(".settings-head h3").textContent, value === "en" ? "This feature" : "此功能");
    }
    for (const value of ["zh-CN", "en", "zh-CN"]) {
      language(value);
      const english = value === "en";
      navigate("minimize");
      receive({ version: 1, type: "minimize-state", ...initialState().minimize,
        entries: 0, pendingCleanup: 0, loadStatus: "fresh", error: "", result: "snapshot", saved: false });
      for (const [id, invalid, chinese, translated] of [
        ["minimize-durationMs", "49", "动画时长需要填写 50 到 2000 毫秒的整数", "Animation duration must be an integer between 50 and 2000 milliseconds."],
        ["minimize-unhideDurationMs", "5001", "任务栏显示时长需要填写 0 到 5000 毫秒的整数", "Taskbar display duration must be an integer between 0 and 5000 milliseconds."],
      ]) {
        const input = find(`#${id}`), count = commands.length;
        input.value = invalid;
        input.dispatchEvent(new Event("change", { bubbles: true }));
        assert.equal(input.value, "450", "invalid values restore the confirmed native setting");
        assert.equal(commands.length, count, "invalid values do not send a command");
        notice(english ? translated : chinese);
      }
      navigate("icons");
      receive({ version: 1, type: "icons-state", ...initialState().icons,
        loadStatus: "fresh", error: "", result: "snapshot", saved: false });
      const delay = find("#icons-delay"), count = commands.length;
      delay.value = "2";
      delay.dispatchEvent(new Event("change", { bubbles: true }));
      assert.equal(delay.value, "5");
      assert.equal(commands.length, count);
      notice(english ? "Auto-hide delay must be an integer between 3 and 60 seconds." : "自动隐藏延迟需要填写 3 到 60 秒的整数");

      navigate("clock");
      find('[data-action="back"]').click();
      for (const [error, chinese, translated] of [
        ["runtime", "桌面时钟启动失败，请检查字体和安装文件", "Could not start the desktop clock. Check the fonts and installation files."],
        ["rollback", "时钟恢复失败，请重新启用组件", "Could not restore the clock. Enable the widget again."],
        ["save", "保存失败，已恢复此前设置，请重试", "Could not save. Previous settings restored. Please try again."],
      ]) {
        clock(error);
        notice(english ? translated : chinese);
      }
      offline(true);
      find('[data-action="toggle"]').click();
      notice(english ? "Host disconnected. Settings were not saved." : "宿主未连接，设置未保存");
      offline(false);
      find("#notice").hidden = true;
      clock();
      assert.equal(find("#notice").hidden, true, "a snapshot without a pending save stays quiet");
      find('[data-action="toggle"]').click();
      assert.equal(commands.at(-1), "v1|clock|enabled|true");
      clock();
      notice(english ? "Applied and saved" : "已应用并保存");
      find("#notice").hidden = true;
      clock();
      assert.equal(find("#notice").hidden, true, "duplicate snapshots do not repeat success");
      find('[data-open="clock"]').click();
      clock("runtime");
      assert.equal(find("#notice").hidden, true, "inline component errors suppress global notifications");
      find('[data-action="back"]').click();
      find('[data-action="back"]').click();
    }
  });
});

test("startup resource failures use the active language and never report ready", {
  skip: !jsdomPath,
}, async () => {
  for (const value of ["en", "zh-CN"]) {
    await withFeedbackApp(async ({ language, failStartup, find, commands }) => {
      language(value);
      await failStartup();
      assert.equal(find("#notice").hidden, false);
      assert.equal(find("#notice").textContent, value === "en"
        ? "Could not load home page resources. Check the UI resources in the installation package."
        : "首页资源加载失败，请检查安装包内的界面资源。");
      assert.equal(commands.includes("v1|ready"), false);
    }, { startupFailure: true });
  }
});
