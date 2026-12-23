/**
 * Promptuary icon wrapper over IconPark (@icon-park/react, Apache-2.0).
 * Copied from brand/templates/icons.jsx. Components import icons from here,
 * never from the library.
 *
 * Size picks the style: 16px and larger are multi-colour; smaller icons are
 * two-tone on light themes and filled on dark ones (IconStyleContext).
 */
import { createContext, createElement, useContext, type CSSProperties } from 'react'
import {
  Search as ParkSearch,
  SettingTwo as ParkSettings,
  Plus as ParkPlus,
  Close as ParkX,
  Delete as ParkTrash,
  Copy as ParkCopy,
  Download as ParkDownload,
  Upload as ParkUpload,
  Sun as ParkSun,
  Moon as ParkMoon,
  Help as ParkHelp,
  Down as ParkChevronDown,
  Right as ParkChevronRight,
  Check as ParkCheck,
  CheckOne as ParkCheckCircle,
  Undo as ParkUndo,
  Lock as ParkLock,
  Attention as ParkWarning,
  Info as ParkInfo,
  FileText as ParkFileText,
  Lightning as ParkZap,
  Computer as ParkDevice,
  HamburgerButton as ParkMenu,
  Shield as ParkShield,
  Platte as ParkTheme,
  History as ParkHistory,
  HardDisk as ParkStorage,
  SettingConfig as ParkSliders,
  Star as ParkStar,
  Contrast as ParkContrast,
  Home as ParkHome,
  Refresh as ParkRefresh,
  ShareTwo as ParkSend,
  Switch as ParkSwap,
  CodeBrackets as ParkBraces,
  Exchange as ParkExchange,
  DifferenceSet as ParkCompare,
  FindOne as ParkFind,
  Transform as ParkCode,
  Key as ParkKey,
  Fingerprint as ParkFingerprint,
  IdCard as ParkId,
  Time as ParkClock,
  Calendar as ParkCalendar,
} from '@icon-park/react'

const SLOTS = ['#0a0b01', '#0a0b02', '#0a0b03', '#0a0b04'] // outer stroke, outer fill, inner stroke, inner fill
export const LARGE_ICON = 16
export const IconStyleContext = createContext<'two-tone' | 'filled'>('two-tone')

export interface IconProps {
  size?: number
  strokeWidth?: number
  variant?: 'outline' | 'filled' | 'two-tone' | 'multi-color'
  className?: string
  style?: CSSProperties
  'aria-hidden'?: boolean
}

// IconPark components share one prop shape; typed loosely here on purpose.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function make(ParkIcon: any, name: string) {
  function Icon({ size = 18, strokeWidth, variant, className, style, 'aria-hidden': ariaHidden }: IconProps) {
    const small = useContext(IconStyleContext)
    const theme = variant ?? (size >= LARGE_ICON ? 'multi-color' : small)
    return createElement(ParkIcon, {
      theme,
      size,
      fill: SLOTS,
      strokeWidth: strokeWidth ? strokeWidth * 2 : 4,
      className: `ip ip-${theme}${className ? ` ${className}` : ''}`,
      style,
      'aria-hidden': ariaHidden ?? true,
    })
  }
  Icon.displayName = name
  return Icon
}

export type IconComponent = ReturnType<typeof make>

export const Search = make(ParkSearch, 'Search')
export const Settings = make(ParkSettings, 'Settings')
export const Plus = make(ParkPlus, 'Plus')
export const X = make(ParkX, 'X')
export const Trash = make(ParkTrash, 'Trash')
export const Copy = make(ParkCopy, 'Copy')
export const Download = make(ParkDownload, 'Download')
export const Upload = make(ParkUpload, 'Upload')
export const Sun = make(ParkSun, 'Sun')
export const Moon = make(ParkMoon, 'Moon')
export const Help = make(ParkHelp, 'Help')
export const ChevronDown = make(ParkChevronDown, 'ChevronDown')
export const ChevronRight = make(ParkChevronRight, 'ChevronRight')
export const Check = make(ParkCheck, 'Check')
export const CheckCircle = make(ParkCheckCircle, 'CheckCircle')
export const Undo = make(ParkUndo, 'Undo')
export const Lock = make(ParkLock, 'Lock')
export const Warning = make(ParkWarning, 'Warning')
export const Info = make(ParkInfo, 'Info')
export const FileText = make(ParkFileText, 'FileText')
export const Zap = make(ParkZap, 'Zap')
export const Device = make(ParkDevice, 'Device')
export const Menu = make(ParkMenu, 'Menu')
export const Shield = make(ParkShield, 'Shield')
export const Theme = make(ParkTheme, 'Theme')
export const History = make(ParkHistory, 'History')
export const Storage = make(ParkStorage, 'Storage')
export const Sliders = make(ParkSliders, 'Sliders')
export const Star = make(ParkStar, 'Star')
export const Contrast = make(ParkContrast, 'Contrast')
export const Home = make(ParkHome, 'Home')
export const Refresh = make(ParkRefresh, 'Refresh')
export const Send = make(ParkSend, 'Send')
export const Swap = make(ParkSwap, 'Swap')
export const Braces = make(ParkBraces, 'Braces')
export const Exchange = make(ParkExchange, 'Exchange')
export const Compare = make(ParkCompare, 'Compare')
export const Find = make(ParkFind, 'Find')
export const Code = make(ParkCode, 'Code')
export const Key = make(ParkKey, 'Key')
export const Fingerprint = make(ParkFingerprint, 'Fingerprint')
export const Id = make(ParkId, 'Id')
export const Clock = make(ParkClock, 'Clock')
export const Calendar = make(ParkCalendar, 'Calendar')
