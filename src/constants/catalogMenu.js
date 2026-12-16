/**
 * The admin keeps a copy in fao/src/constants/catalogMenu.js (Device Category → "Menu trên web").
 * Change both files together.
 *
 * Two-level catalogue menu (brand → sub-group), built on top of the CMS categories.
 *
 * Each sub-group is a "virtual" category: the union of one or more CMS categories (matched by
 * name, case/diacritic-insensitive), optionally narrowed to / excluding some modelKeys or the
 * members of another CMS category. CMS categories not used by any group still get their own
 * top-level tab, so a category added in the admin never disappears from the menu.
 */

const FULLFRAME_CANON = ["R", "R8", "RP", "RP24105", "R6", "R6M2", "R5", "5D4"];
const FUJI_COMPACT = ["X100V", "X100F", "X100VI"];
const FUJI_INSTAX = ["ISEV"];
const DJI_POCKET = ["PK3", "PK4", "PK4P"];

export const CATALOG_MENU = [
  {
    id: "canon",
    label: "Canon",
    subs: [
      { id: "all", label: "Tất cả", cats: ["canon", "len + flash canon"] },
      { id: "daily", label: "Daily", cats: ["canon"], excludeCats: ["ixy"], excludeKeys: FULLFRAME_CANON },
      { id: "ixy", label: "IXY", cats: ["ixy"] },
      { id: "fullframe", label: "Fullframe", cats: ["canon"], keys: FULLFRAME_CANON },
      { id: "acc", label: "Len & Flash", cats: ["len + flash canon"] },
    ],
  },
  {
    id: "fuji",
    label: "Fujifilm",
    subs: [
      { id: "all", label: "Tất cả", cats: ["fujifilm", "len + flash fujifilm"] },
      { id: "daily", label: "Daily", cats: ["fujifilm"], excludeKeys: [...FUJI_COMPACT, ...FUJI_INSTAX] },
      { id: "compact", label: "Compact", cats: ["fujifilm"], keys: FUJI_COMPACT },
      { id: "instax", label: "Instax", cats: ["fujifilm"], keys: FUJI_INSTAX },
      { id: "acc", label: "Len & Flash", cats: ["len + flash fujifilm"] },
    ],
  },
  {
    id: "video",
    label: "Chuyên quay",
    subs: [
      { id: "all", label: "Tất cả", cats: ["dji", "insta360"] },
      { id: "pocket", label: "DJI Pocket", cats: ["dji"], keys: DJI_POCKET },
      { id: "insta", label: "Insta360", cats: ["insta360"] },
      { id: "gear", label: "Gimbal & Mic", cats: ["dji"], excludeKeys: DJI_POCKET },
    ],
  },
  { id: "sony", label: "Sony", subs: [{ id: "all", label: "Tất cả", cats: ["sony"] }] },
  { id: "ricoh", label: "Ricoh", subs: [{ id: "all", label: "Tất cả", cats: ["ricoh"] }] },
  { id: "concert", label: "Đu Concert", subs: [{ id: "all", label: "Tất cả", cats: ["du concert"] }] },
  { id: "tripod", label: "Chân máy", subs: [{ id: "all", label: "Tất cả", cats: ["chan may anh"] }] },
];

export function normalizeCategoryName(name = "") {
  return String(name)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @param {Array} cmsCategories mergedCategories entries that come from the CMS (have apiCategoryId)
 * @returns {{ virtualCategories: Array, groups: Array<{key,label,subs:Array<{key,label}>, cmsKeys:Set}> }}
 */
export function buildCatalogMenu(cmsCategories) {
  const byName = new Map(cmsCategories.map((c) => [normalizeCategoryName(c.label), c]));
  const used = new Set();
  const virtualCategories = [];
  const groups = [];

  for (const group of CATALOG_MENU) {
    const subs = [];
    const cmsKeys = new Set();
    for (const sub of group.subs) {
      const parts = sub.cats.map((n) => byName.get(n)).filter(Boolean);
      if (!parts.length) continue;
      parts.forEach((p) => {
        used.add(p.key);
        cmsKeys.add(p.key);
      });
      const key = `menu_${group.id}_${sub.id}`;
      virtualCategories.push({
        key,
        label: `${group.label} · ${sub.label}`,
        menuParts: parts,
        menuExcludeParts: (sub.excludeCats || []).map((n) => byName.get(n)).filter(Boolean),
        menuKeys: sub.keys ? new Set(sub.keys) : null,
        menuExcludeKeys: sub.excludeKeys ? new Set(sub.excludeKeys) : null,
      });
      subs.push({ key, label: sub.label });
    }
    if (subs.length) groups.push({ key: group.id, label: group.label, subs, cmsKeys });
  }

  // CMS categories nobody grouped → their own top-level tab.
  for (const cat of cmsCategories) {
    if (used.has(cat.key)) continue;
    groups.push({
      key: cat.key,
      label: cat.label,
      subs: [{ key: cat.key, label: "Tất cả" }],
      cmsKeys: new Set([cat.key]),
    });
  }

  return { virtualCategories, groups };
}
