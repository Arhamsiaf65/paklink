import { theme as antdTheme, type ThemeConfig } from "antd";
import { darkPalette, lightPalette, radii, type Palette } from "./palette";

const FONT_FAMILY = "var(--font-sans), system-ui, -apple-system, 'Segoe UI', sans-serif";

function buildTheme(palette: Palette, isDark: boolean): ThemeConfig {
  return {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    cssVar: { key: "paklink" },
    hashed: false,
    token: {
      colorPrimary: palette.primary,
      colorInfo: palette.blue,
      colorSuccess: palette.green,
      colorWarning: palette.amberDeep,
      colorError: palette.red,
      colorLink: palette.primaryText,
      colorLinkHover: palette.primaryHover,
      colorLinkActive: palette.primaryActive,

      colorBgLayout: palette.paper,
      colorBgContainer: palette.card,
      colorBgElevated: palette.card,
      colorBorder: palette.line,
      colorBorderSecondary: palette.line,
      colorSplit: palette.line,
      colorFillAlter: palette.paperDim,

      colorText: palette.text,
      colorTextSecondary: palette.textDim,
      colorTextTertiary: palette.textFaint,
      colorTextDescription: palette.textDim,
      colorTextHeading: palette.text,

      fontFamily: FONT_FAMILY,
      fontSize: 14,
      borderRadius: radii.sm,
      borderRadiusLG: radii.lg,
      borderRadiusSM: 6,
      controlHeight: 38,
      controlHeightLG: 44,
      boxShadowTertiary: palette.shadowSm,
      wireframe: false,
    },
    components: {
      Layout: {
        siderBg: palette.card,
        // The header is frosted glass (`.nav-glass` in globals.css) so content scrolls softly behind it.
        headerBg: "transparent",
        bodyBg: palette.paper,
        headerHeight: 72,
        headerPadding: "0 24px",
        triggerBg: palette.card,
        triggerColor: palette.text,
      },
      Menu: {
        itemBg: "transparent",
        subMenuItemBg: "transparent",
        itemColor: palette.text,
        itemHoverColor: palette.primaryText,
        itemHoverBg: palette.primarySoft,
        itemSelectedBg: palette.brandFill,
        itemSelectedColor: palette.brandInk,
        itemActiveBg: palette.primarySoft,
        itemHeight: 46,
        itemBorderRadius: 999,
        itemMarginInline: 12,
        iconSize: 18,
        collapsedIconSize: 18,
        groupTitleColor: palette.textFaint,
        groupTitleFontSize: 11,
        activeBarBorderWidth: 0,
        fontSize: 15,
      },
      Card: {
        headerFontSize: 16,
        headerHeight: 60,
        bodyPadding: 24,
      },
      Table: {
        headerBg: palette.paperDim,
        headerColor: palette.text,
        headerSplitColor: "transparent",
        rowHoverBg: palette.paper,
        borderColor: palette.line,
        cellPaddingBlock: 14,
        cellPaddingInline: 20,
      },
      Tabs: {
        itemColor: palette.textDim,
        itemSelectedColor: palette.primaryText,
        itemHoverColor: palette.primaryText,
        inkBarColor: palette.primary,
        titleFontSize: 15,
        horizontalItemGutter: 32,
      },
      Button: {
        fontWeight: 500,
        primaryShadow: `0 10px 24px color-mix(in srgb, ${palette.brandFill} 28%, transparent)`,
        defaultShadow: "none",
        dangerShadow: "none",
      },
      Breadcrumb: {
        itemColor: palette.textDim,
        lastItemColor: palette.text,
        linkColor: palette.textDim,
        linkHoverColor: palette.primaryText,
        separatorColor: palette.textFaint,
      },
      Tag: {
        defaultBg: palette.paperDim,
        defaultColor: palette.textDim,
      },
      Statistic: {
        contentFontSize: 28,
      },
      Segmented: {
        itemSelectedBg: palette.card,
        trackBg: palette.paperDim,
      },
      Badge: {
        dotSize: 8,
      },
    },
  };
}

export const lightTheme = buildTheme(lightPalette, false);
export const darkTheme = buildTheme(darkPalette, true);
