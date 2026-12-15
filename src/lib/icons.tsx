// Единый набор иконок: Tabler. В базе хранится имя («IconCoffee»), проверяемое по этому списку.
import {
  IconApple, IconBallFootball, IconBabyCarriage, IconBarbell, IconBeach, IconBed, IconBeer,
  IconBike, IconBook, IconBread, IconBriefcase, IconBuildingBank, IconBulb, IconBus, IconCake,
  IconCamera, IconCandy, IconCar, IconCarrot, IconCash, IconChartLine, IconCircle, IconCoffee,
  IconCoin, IconCookie, IconCreditCard, IconCup, IconDeviceGamepad2, IconDeviceLaptop,
  IconDeviceMobile, IconDiamond, IconDots, IconDroplet, IconFish, IconFlame, IconGasStation,
  IconGift, IconGlassCocktail, IconGlassFull, IconHammer, IconHeadphones, IconHeart,
  IconHeartbeat, IconHome, IconIceCream, IconMail, IconMeat, IconMilk, IconMotorbike,
  IconMountain, IconMovie, IconMusic, IconPalette, IconParking, IconPaw, IconPhone, IconPigMoney,
  IconPill, IconPizza, IconPlane, IconPlant, IconQuestionMark, IconReceipt, IconReceiptTax,
  IconRun, IconSalad, IconScissors, IconSchool, IconShirt, IconShoppingBag, IconShoppingCart,
  IconSofa, IconSoup, IconSparkles, IconStar, IconStethoscope, IconSwimming, IconTent,
  IconTicket, IconTool, IconToolsKitchen2, IconTrain, IconTrees, IconTrendingUp, IconUmbrella,
  IconWallet, IconWashMachine, IconWifi, IconYoga,
  type Icon,
} from '@tabler/icons-react'

export const ICONS: Record<string, Icon> = {
  IconShoppingCart, IconToolsKitchen2, IconCoffee, IconMotorbike, IconCandy, IconBeer,
  IconGlassFull, IconGlassCocktail, IconPizza, IconApple, IconCarrot, IconSalad, IconBread,
  IconSoup, IconIceCream, IconMilk, IconFish, IconMeat, IconCookie, IconCake, IconCup, IconBus,
  IconCar, IconGasStation, IconTrain, IconPlane, IconBike, IconParking, IconHome, IconBulb,
  IconWifi, IconDeviceMobile, IconHammer, IconSofa, IconBed, IconWashMachine, IconDroplet,
  IconFlame, IconPlant, IconTool, IconHeartbeat, IconPill, IconStethoscope, IconBarbell,
  IconYoga, IconRun, IconSwimming, IconBallFootball, IconMovie, IconMusic, IconDeviceGamepad2,
  IconBook, IconTicket, IconBeach, IconPalette, IconCamera, IconHeadphones, IconTent,
  IconMountain, IconTrees, IconShirt, IconScissors, IconSparkles, IconDiamond, IconGift,
  IconPaw, IconBabyCarriage, IconSchool, IconBriefcase, IconDeviceLaptop, IconShoppingBag,
  IconUmbrella, IconReceipt, IconReceiptTax, IconCash, IconWallet, IconCoin, IconPigMoney,
  IconBuildingBank, IconCreditCard, IconTrendingUp, IconChartLine, IconStar, IconHeart,
  IconMail, IconPhone, IconDots, IconCircle, IconQuestionMark,
}

export const ICON_NAMES = Object.keys(ICONS)

/** Единый стиль иконок: плитка в цветах приложения с мягким свечением. bare — голая иконка (внутри кнопок-плиток). */
export function CategoryIcon({ name, size = 20, bare = false }: { name: string; size?: number; bare?: boolean }) {
  const C = ICONS[name] ?? IconCircle
  const svg = <C size={size} stroke={1.75} aria-hidden />
  if (bare) return svg
  return (
    <span className="ico" style={{ ['--ico' as string]: `${size + 18}px` }}>
      {svg}
    </span>
  )
}
