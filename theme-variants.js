(() => {
  'use strict';

  const key = 'project30_theme_pack_v1';
  const page = document.body?.classList.contains('page-analytics') ? 'analytics' : 'calendar';

  const packs = [
    {
      id: 'mineral-honey',
      calendar: {
        meta: '#bec9c3', pageBg: '#bec9c3', text: '#273b3d', emblem: 'brightness(.62) sepia(.09)',
        envBase1: '#e4e0cb', envBase2: '#bccabf', envBase3: '#9eb2ae', envBase4: '#87a3b2',
        envHighlight: '#ece7cf', stone1: 'rgba(236,228,199,.90)', stone2: 'rgba(212,211,190,.64)',
        blue1: 'rgba(94,137,163,.79)', blue2: 'rgba(114,159,176,.56)',
        teal1: 'rgba(72,133,130,.80)', teal2: 'rgba(111,156,145,.55)',
        amber1: 'rgba(201,176,127,.48)', amber2: 'rgba(196,186,151,.20)',
        sage1: 'rgba(137,165,149,.61)', sage2: 'rgba(166,184,154,.30)',
        ribbonA: 'rgba(236,222,188,.14)', ribbonB: 'rgba(98,136,161,.12)', ribbonC: 'rgba(223,220,194,.18)',
        light: 'rgba(246,246,212,.30)', vignette: 'rgba(34,56,60,.13)',
        navBg: 'rgba(232,233,217,.56)', navBorder: 'rgba(255,250,226,.46)', navInk: '#465a5f',
        navActiveBg: 'rgba(43,61,67,.87)', navActiveInk: '#f7f3e9', navHoverBg: 'rgba(240,242,231,.55)',
        panelFrom: 'rgba(36,54,61,.95)', panelTo: 'rgba(24,41,48,.94)', panelBorder: 'rgba(222,241,232,.25)',
        panelGlow: 'rgba(183,220,210,.16)', title: '#c6d7d2', ink: '#f9f7f0', muted: '#c5d5d0',
        progressA: '#76b4b0', progressB: '#c8caa4', hoverBg: 'rgba(146,196,189,.20)', hoverBorder: 'rgba(166,217,202,.53)',
        good1: 'rgba(83,153,119,.51)', good2: 'rgba(58,122,109,.35)', goodBorder: 'rgba(131,211,169,.76)',
        bad1: 'rgba(180,115,74,.46)', bad2: 'rgba(141,85,62,.34)', badBorder: 'rgba(221,158,107,.69)',
        todayOutline: 'rgba(178,214,202,.90)', iconHoverBg: 'rgba(140,187,178,.20)', iconHoverBorder: 'rgba(186,227,210,.52)',
      },
      analytics: {
        meta: '#dac8b0', pageBg1: '#ddd2bf', pageBg2: '#ddc6a6', pageBg3: '#bcb1a9', pageBg4: '#aab0b4', ink: '#302e2b', muted: '#655b4f',
        good: '#437963', bad: '#ad7357', border: 'rgba(241,228,209,.65)',
        envA: '#e7d7be', envB: 'rgba(162,171,177,.32)', envC1: '#dacdb9', envC2: '#ddc7a7', envC3: '#b7b1ac',
        envOverlay1: 'rgba(242,227,198,.26)', envOverlay2: 'rgba(222,176,124,.10)', envOverlay3: 'rgba(119,140,154,.12)',
        vignette: 'rgba(73,58,47,.18)',
        honey1: 'rgba(220,161,93,.76)', honey2: 'rgba(219,160,104,.58)', honey3: 'rgba(219,170,117,.24)',
        caramel1: 'rgba(153,104,80,.60)', caramel2: 'rgba(174,126,98,.45)',
        blue1: 'rgba(98,131,159,.72)', blue2: 'rgba(122,148,168,.57)', blue3: 'rgba(151,168,178,.16)',
        ochre1: 'rgba(180,147,108,.56)', ochre2: 'rgba(196,171,134,.39)',
        oat1: 'rgba(232,216,184,.78)', oat2: 'rgba(224,206,171,.56)',
        silkA: 'rgba(239,218,175,.24)', silkB: 'rgba(108,138,158,.14)', glow: 'rgba(248,226,183,.21)', grainMode: 'multiply',
        navBg: 'rgba(235,222,201,.58)', navBorder: 'rgba(248,232,207,.60)', activeBg1: 'rgba(250,239,217,.87)', activeBg2: 'rgba(231,219,197,.63)',
        navInk: '#665b4d', navActiveInk: '#3d3931', cardFrom: 'rgba(241,229,208,.75)', cardTo: 'rgba(227,216,196,.57)', cardBorder: 'rgba(249,233,207,.59)',
      }
    },
    {
      id: 'coastal-sand',
      calendar: {
        meta: '#c8cbc2', pageBg: '#c8cbc2', text: '#25373b', emblem: 'brightness(.60) sepia(.08)',
        envBase1: '#ebe3d1', envBase2: '#c7cbc0', envBase3: '#9bb1ab', envBase4: '#7c9cab', envHighlight: '#f2ead6',
        stone1: 'rgba(239,229,205,.92)', stone2: 'rgba(219,211,191,.66)', blue1: 'rgba(99,145,172,.80)', blue2: 'rgba(123,169,185,.57)',
        teal1: 'rgba(104,152,144,.76)', teal2: 'rgba(131,170,154,.52)', amber1: 'rgba(208,185,134,.44)', amber2: 'rgba(214,201,164,.20)',
        sage1: 'rgba(168,182,152,.52)', sage2: 'rgba(191,197,168,.24)', ribbonA: 'rgba(233,220,192,.13)', ribbonB: 'rgba(119,156,176,.13)', ribbonC: 'rgba(238,229,200,.18)',
        light: 'rgba(248,243,220,.31)', vignette: 'rgba(31,56,61,.12)', navBg: 'rgba(239,236,224,.58)', navBorder: 'rgba(255,251,238,.48)', navInk: '#41565d', navActiveBg: 'rgba(41,60,66,.88)', navActiveInk: '#f8f5ed', navHoverBg: 'rgba(244,245,238,.60)',
        panelFrom: 'rgba(35,55,62,.95)', panelTo: 'rgba(24,43,50,.95)', panelBorder: 'rgba(227,243,236,.26)', panelGlow: 'rgba(189,223,215,.17)', title: '#cbd8d3', ink: '#f9f6ef', muted: '#cad8d4', progressA: '#89bdb5', progressB: '#d8d1a4', hoverBg: 'rgba(165,206,199,.20)', hoverBorder: 'rgba(188,226,214,.54)', good1: 'rgba(88,155,128,.49)', good2: 'rgba(62,127,116,.34)', goodBorder: 'rgba(137,209,178,.72)', bad1: 'rgba(184,126,84,.45)', bad2: 'rgba(151,94,68,.33)', badBorder: 'rgba(223,166,118,.66)', todayOutline: 'rgba(188,221,211,.94)', iconHoverBg: 'rgba(149,193,184,.20)', iconHoverBorder: 'rgba(193,229,216,.54)',
      },
      analytics: {
        meta: '#e1d0b9', pageBg1: '#e5dac8', pageBg2: '#dfc8a7', pageBg3: '#c2b8af', pageBg4: '#b0bbc0', ink: '#302d2a', muted: '#65594d', good: '#4b7f6c', bad: '#b17655', border: 'rgba(243,231,212,.68)',
        envA: '#eadcc4', envB: 'rgba(173,183,189,.30)', envC1: '#e2d4be', envC2: '#e0c8a5', envC3: '#bcb5b0', envOverlay1: 'rgba(244,232,205,.26)', envOverlay2: 'rgba(225,180,118,.10)', envOverlay3: 'rgba(124,145,161,.12)', vignette: 'rgba(72,58,47,.17)', honey1: 'rgba(224,170,102,.70)', honey2: 'rgba(228,175,117,.52)', honey3: 'rgba(226,183,130,.22)', caramel1: 'rgba(174,116,90,.58)', caramel2: 'rgba(191,136,102,.42)', blue1: 'rgba(101,142,170,.68)', blue2: 'rgba(130,161,179,.52)', blue3: 'rgba(166,180,188,.13)', ochre1: 'rgba(191,158,111,.54)', ochre2: 'rgba(209,186,142,.34)', oat1: 'rgba(236,219,187,.76)', oat2: 'rgba(229,210,174,.53)', silkA: 'rgba(243,223,181,.22)', silkB: 'rgba(113,146,170,.13)', glow: 'rgba(249,229,186,.20)', grainMode: 'multiply', navBg: 'rgba(239,225,202,.58)', navBorder: 'rgba(249,233,206,.62)', activeBg1: 'rgba(251,241,220,.88)', activeBg2: 'rgba(233,220,197,.66)', navInk: '#665a4d', navActiveInk: '#3e392f', cardFrom: 'rgba(243,231,211,.75)', cardTo: 'rgba(230,220,199,.58)', cardBorder: 'rgba(251,235,208,.60)',
      }
    },
    {
      id: 'sage-horizon',
      calendar: {
        meta: '#c1c7b9', pageBg: '#c1c7b9', text: '#29383a', emblem: 'brightness(.59) sepia(.07)', envBase1: '#e5deca', envBase2: '#bfc6b9', envBase3: '#94aa9f', envBase4: '#7f97a3', envHighlight: '#efe7d1', stone1: 'rgba(237,228,203,.90)', stone2: 'rgba(214,208,188,.62)', blue1: 'rgba(92,127,150,.74)', blue2: 'rgba(111,145,164,.50)', teal1: 'rgba(89,139,124,.74)', teal2: 'rgba(116,159,143,.48)', amber1: 'rgba(190,170,119,.38)', amber2: 'rgba(192,183,151,.16)', sage1: 'rgba(156,173,135,.58)', sage2: 'rgba(186,197,155,.24)', ribbonA: 'rgba(230,223,190,.12)', ribbonB: 'rgba(103,135,152,.10)', ribbonC: 'rgba(214,215,190,.16)', light: 'rgba(243,241,210,.28)', vignette: 'rgba(31,49,54,.14)', navBg: 'rgba(233,234,220,.56)', navBorder: 'rgba(250,248,231,.45)', navInk: '#48585a', navActiveBg: 'rgba(46,63,65,.86)', navActiveInk: '#f7f4ec', navHoverBg: 'rgba(243,244,234,.54)', panelFrom: 'rgba(38,54,56,.95)', panelTo: 'rgba(28,42,44,.94)', panelBorder: 'rgba(224,241,233,.23)', panelGlow: 'rgba(194,219,201,.14)', title: '#cad7cf', ink: '#f6f6f0', muted: '#c8d4cc', progressA: '#8bb6a8', progressB: '#cfc89f', hoverBg: 'rgba(155,194,180,.18)', hoverBorder: 'rgba(177,217,203,.48)', good1: 'rgba(92,151,111,.48)', good2: 'rgba(63,122,98,.33)', goodBorder: 'rgba(139,205,154,.70)', bad1: 'rgba(168,122,80,.42)', bad2: 'rgba(134,96,68,.30)', badBorder: 'rgba(215,165,118,.62)', todayOutline: 'rgba(183,214,199,.88)', iconHoverBg: 'rgba(145,183,174,.18)', iconHoverBorder: 'rgba(188,223,208,.48)',
      },
      analytics: {
        meta: '#d6c8af', pageBg1: '#ddd3c2', pageBg2: '#d8c4a5', pageBg3: '#bbb5ab', pageBg4: '#a9b4b5', ink: '#2f2e2a', muted: '#655c4d', good: '#4a7a60', bad: '#a87456', border: 'rgba(240,228,208,.65)', envA: '#e4d8c2', envB: 'rgba(169,177,180,.28)', envC1: '#ddd0bb', envC2: '#d8c5a5', envC3: '#bbb5ad', envOverlay1: 'rgba(243,230,203,.24)', envOverlay2: 'rgba(211,175,115,.09)', envOverlay3: 'rgba(112,139,148,.10)', vignette: 'rgba(69,57,47,.16)', honey1: 'rgba(212,166,100,.66)', honey2: 'rgba(216,172,116,.48)', honey3: 'rgba(225,190,136,.20)', caramel1: 'rgba(154,114,90,.54)', caramel2: 'rgba(170,126,101,.39)', blue1: 'rgba(106,136,152,.58)', blue2: 'rgba(132,156,165,.44)', blue3: 'rgba(168,180,181,.11)', ochre1: 'rgba(182,153,111,.46)', ochre2: 'rgba(200,180,142,.30)', oat1: 'rgba(235,216,186,.72)', oat2: 'rgba(225,208,171,.48)', silkA: 'rgba(241,219,180,.18)', silkB: 'rgba(111,137,148,.11)', glow: 'rgba(246,224,181,.17)', grainMode: 'multiply', navBg: 'rgba(236,223,201,.56)', navBorder: 'rgba(246,231,206,.57)', activeBg1: 'rgba(250,241,220,.86)', activeBg2: 'rgba(231,219,196,.62)', navInk: '#63574b', navActiveInk: '#3d382f', cardFrom: 'rgba(240,229,209,.71)', cardTo: 'rgba(228,217,197,.55)', cardBorder: 'rgba(248,232,206,.58)',
      }
    },
    {
      id: 'amber-lagoon',
      calendar: {
        meta: '#c8c9bf', pageBg: '#c8c9bf', text: '#24363b', emblem: 'brightness(.61) sepia(.08)', envBase1: '#ece3cf', envBase2: '#c5cabc', envBase3: '#9ab2af', envBase4: '#7d98a5', envHighlight: '#f5ead5', stone1: 'rgba(243,233,208,.92)', stone2: 'rgba(220,213,191,.63)', blue1: 'rgba(88,133,158,.77)', blue2: 'rgba(111,157,174,.53)', teal1: 'rgba(74,140,142,.77)', teal2: 'rgba(102,162,159,.50)', amber1: 'rgba(214,183,125,.46)', amber2: 'rgba(218,201,157,.18)', sage1: 'rgba(148,173,162,.54)', sage2: 'rgba(172,190,176,.26)', ribbonA: 'rgba(238,224,189,.14)', ribbonB: 'rgba(107,145,168,.12)', ribbonC: 'rgba(223,220,194,.17)', light: 'rgba(247,243,215,.29)', vignette: 'rgba(28,50,58,.14)', navBg: 'rgba(236,236,223,.58)', navBorder: 'rgba(250,248,231,.46)', navInk: '#44585d', navActiveBg: 'rgba(41,60,67,.88)', navActiveInk: '#f7f3ea', navHoverBg: 'rgba(243,245,236,.55)', panelFrom: 'rgba(36,55,63,.95)', panelTo: 'rgba(24,41,48,.94)', panelBorder: 'rgba(223,240,233,.24)', panelGlow: 'rgba(191,224,216,.16)', title: '#cbd8d4', ink: '#f9f6ef', muted: '#c8d6d2', progressA: '#7bb7ba', progressB: '#d2cc9a', hoverBg: 'rgba(150,201,197,.20)', hoverBorder: 'rgba(176,223,216,.52)', good1: 'rgba(79,156,126,.48)', good2: 'rgba(55,127,119,.34)', goodBorder: 'rgba(129,210,177,.72)', bad1: 'rgba(184,130,78,.44)', bad2: 'rgba(149,94,68,.31)', badBorder: 'rgba(223,170,116,.65)', todayOutline: 'rgba(183,219,208,.92)', iconHoverBg: 'rgba(146,197,192,.20)', iconHoverBorder: 'rgba(188,228,218,.52)',
      },
      analytics: {
        meta: '#dfcfb6', pageBg1: '#e5d9c6', pageBg2: '#dcc6a5', pageBg3: '#bfb5a8', pageBg4: '#a8b6bc', ink: '#302d2a', muted: '#655a4d', good: '#407867', bad: '#a97053', border: 'rgba(242,229,209,.66)', envA: '#ebdcc5', envB: 'rgba(158,176,187,.28)', envC1: '#e1d3bc', envC2: '#ddc6a6', envC3: '#bcb5ae', envOverlay1: 'rgba(244,230,205,.24)', envOverlay2: 'rgba(225,177,111,.10)', envOverlay3: 'rgba(114,146,170,.12)', vignette: 'rgba(70,57,46,.17)', honey1: 'rgba(219,169,93,.68)', honey2: 'rgba(222,176,118,.50)', honey3: 'rgba(222,190,139,.21)', caramel1: 'rgba(164,111,82,.56)', caramel2: 'rgba(184,133,100,.40)', blue1: 'rgba(96,138,168,.60)', blue2: 'rgba(127,163,183,.46)', blue3: 'rgba(164,183,191,.12)', ochre1: 'rgba(192,154,106,.50)', ochre2: 'rgba(210,181,137,.32)', oat1: 'rgba(236,219,187,.74)', oat2: 'rgba(229,210,174,.51)', silkA: 'rgba(242,220,179,.21)', silkB: 'rgba(117,150,176,.12)', glow: 'rgba(248,226,182,.18)', grainMode: 'multiply', navBg: 'rgba(238,224,201,.56)', navBorder: 'rgba(248,233,206,.58)', activeBg1: 'rgba(251,241,220,.87)', activeBg2: 'rgba(233,220,197,.63)', navInk: '#66594a', navActiveInk: '#3d392f', cardFrom: 'rgba(242,230,210,.72)', cardTo: 'rgba(228,217,197,.56)', cardBorder: 'rgba(250,234,207,.59)',
      }
    }
  ];

  function getPack(){
    try {
      const stored = sessionStorage.getItem(key);
      if (stored) {
        const found = packs.find(p => p.id === stored);
        if (found) return found;
      }
      const pick = packs[Math.floor(Math.random()*packs.length)];
      sessionStorage.setItem(key, pick.id);
      return pick;
    } catch (e) {
      return packs[Math.floor(Math.random()*packs.length)];
    }
  }

  function setVars(target, vars, prefix) {
    if (!target || !vars) return;
    for (const [k,v] of Object.entries(vars)) {
      target.style.setProperty(`--${prefix}-${k.replace(/([A-Z0-9])/g, '-$1').toLowerCase()}`, v);
    }
  }

  const pack = getPack();
  document.documentElement.dataset.themePack = pack.id;
  setVars(document.body, pack[page], page === 'calendar' ? 'cal' : 'wa');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && pack[page]?.meta) meta.setAttribute('content', pack[page].meta);
})();
