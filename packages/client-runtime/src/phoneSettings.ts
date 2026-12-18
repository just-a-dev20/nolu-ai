/** Group a filtered index without changing the app-specific navigation or search metadata. */
export function phoneSettingsGroups<Row extends { readonly id: string }>(
  sections: readonly { readonly rows: readonly Row[] }[],
  searching: boolean,
): Row[][] {
  const connections: Row[] = [];
  const appearance: Row[] = [];
  const preferences: Row[] = [];
  const others: Row[][] = [];
  for (const section of sections) {
    const rest: Row[] = [];
    for (const row of section.rows) {
      switch (row.id) {
        case "environments":
        case "SettingsEnvironments":
        case "providers":
        case "SettingsProviderAccounts":
          connections.push(row);
          break;
        case "appearance":
        case "SettingsAppearance":
          appearance.push(row);
          break;
        case "general":
        case "SettingsOrganization":
          preferences.unshift(row);
          break;
        case "voice":
        case "SettingsVoice":
        case "thread-rows":
        case "SettingsThreadRows":
        case "navigation-tabs":
        case "SettingsNavigation":
        case "chat":
        case "SettingsFollowUp":
        case "keyboard":
        case "SettingsKeyboard":
          preferences.push(row);
          break;
        case "about":
        case "SettingsAbout":
          // The info button opens About. Keep matching results for searches like "version".
          if (searching) rest.push(row);
          break;
        default:
          rest.push(row);
      }
    }
    if (rest.length) others.push(rest);
  }
  return [connections, appearance, preferences, ...others].filter((group) => group.length > 0);
}
