// Polish. Same shape as `en` (see `Messages`). `{name}` placeholders survive translation.
import type { Messages } from "./en";

export const pl: Messages = {
  layout: {
    defaultTitle: "Nolu AI",
    defaultDescription: "Nolu AI. Open source'owa płaszczyzna sterowania dla agentów kodujących.",
    socialImageAlt:
      "Nolu AI: open source'owa płaszczyzna sterowania dla agentów kodujących, z Claude Code, Codex, OpenCode, Grok Build, Muse Code i Antigravity.",
    homeLabel: "Strona główna Nolu AI",
    docs: "Dokumentacja",
    webApp: "Wersja webowa",
    download: "Zainstaluj",
    language: "Język",
    mitLicensed: "Licencja MIT",
    unofficial: "Nieoficjalny fork T3 Code. Niepowiązany z T3 Tools, Inc.",
    iosApp: "Aplikacja na iOS",
    androidApp: "Aplikacja na Androida",
    terms: "Warunki",
    privacy: "Prywatność",
    security: "Bezpieczeństwo",
  },
  home: {
    title: "Nolu AI | Open source'owa płaszczyzna sterowania dla agentów kodujących",
    description: "Nolu AI. Open source'owa płaszczyzna sterowania dla agentów kodujących.",
    heroTitle: ["Twoi agenci,", "czaty i asystenci.", "Jedno miejsce."],
    heroSub:
      "Orkiestruj Claude Code, Codex, Antigravity, OpenCode, Grok Build i Muse Code z jednego miejsca. Używaj własnej subskrypcji. Sforkuj całość.",
    sourceLink: "Zobacz kod źródłowy",
    alsoOnPhone: "Dostępne też na telefonie:",
    screenshotAlt: "Nolu AI",
    harnessTitle: "Przynieś własną subskrypcję",
    harnessBody:
      "Nolu AI nie odsprzedaje tokenów. Podłącz Claude Code, Codex, Antigravity, OpenCode, Grok Build lub Muse Code z danymi uwierzytelniającymi, które już masz. My nimi orkiestrujemy, a Ty zachowujesz swój plan.",
    googleSignIn: "Logowanie Google",
    harnessPoints: [
      "Bez odsprzedaży kluczy. Bez limitów.",
      "Zmieniaj modele w trakcie wątku.",
      "Dodaj kolejnych agentów w ustawieniach.",
    ],
    gitVisualLabel:
      "Ilustracja przepływu Git w Nolu AI: przegląd diffa, commit i push zmian oraz otwarcie pull requesta.",
    prReady: "Gotowy",
    prCommits: "3 commity",
    viewDiff: "Zobacz diff",
    openPullRequest: "Otwórz pull request",
    commitPush: "Commit i push",
    gitTitle: "Jeden przycisk: commit, push i PR.",
    gitBody:
      "Każdy wątek agenta pisze na własnej gałęzi. Gdy wszystko wygląda dobrze, jeden przycisk otwiera PR na GitHubie z wygenerowanym tytułem, opisem i listą zmian. Bez tańczenia w terminalu.",
    gitPoints: [
      "Automatycznie generowane tytuły i opisy PR",
      "Przegląd diffa przed pushem",
      "Draft PR, stack PR, amend PR",
      "Działa z Twoim istniejącym logowaniem do GitHuba",
    ],
    openTitle: "Zmień, co tylko chcesz.",
    openPoints: [
      { lead: "Zmień interfejs.", rest: "Przystosuj każdy ekran do własnego gustu." },
      { lead: "Dodaj agenta.", rest: "Podłącz własne narzędzia, modele i przepływy." },
      {
        lead: "Wydaj własną wersję.",
        rest: "Hostuj samodzielnie albo dystrybuuj jako swój produkt.",
      },
    ],
    forkOnGithub: "Forkuj na GitHubie",
    browseSource: "Przeglądaj kod źródłowy",
    ctaTitle: "Twoi agenci zasługują na coś lepszego niż terminal.",
    ctaSub:
      "Nolu AI jest darmowy, open source i szybki. Zainstaluj go, podłącz harness, za który już płacisz, i pozwól agentom zabrać się do pracy.",
  },
  download: {
    title: "Zainstaluj | Nolu AI",
    description: "Zbuduj Nolu AI z kodu źródłowego",
    breadcrumb: "Zainstaluj",
    heading: "Zbuduj Nolu AI z kodu źródłowego",
    channelLabel: "Kanał wydań",
    stable: "Stabilna",
    nightly: "Nightly",
    intelNote: "Masz Maca z Intelem? {link}.",
    intelLink: "Pobierz wersję x64",
    linuxNote:
      "Aby korzystać z aktualizacji w aplikacji, zainstaluj pakiet .deb lub uruchom plik AppImage bezpośrednio. Rozpakowane kopie nie mogą się same aktualizować.",
    mobile: "Mobile",
    terminal: "Terminal",
    allBuilds: "Wszystkie wersje znajdziesz na: {link}",
    releasesPage: "stronie wydań na GitHubie",
    builtAgo: "Zbudowano {age}",
    releasesFallback: "Wydania",
  },
};
