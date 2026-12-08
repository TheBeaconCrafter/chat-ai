import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react'
import { AudioLines, Database, ExternalLink, ImagePlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import BrandLogo from '../Others/BrandLogo'
import { useBrand } from '../../config/BrandProvider'
import { isArcanasEnabled } from '../../utils/modules'

const items = [
  {
    id: 'image_ai',
    href: 'https://image-ai.academiccloud.de/',
    Icon: ImagePlus,
  },
  {
    id: 'voice_ai',
    href: 'https://voice-ai.academiccloud.de/',
    Icon: AudioLines,
  },
  {
    id: 'rag_manager',
    href: 'https://chat-ai.academiccloud.de/arcanas/',
    Icon: Database,
    enabled: () => isArcanasEnabled(),
  },
]

// `compact` is the app header's size: a 28px-high mark in a tight hit area.
export default function AiServicesMenu({ compact = false }: { compact?: boolean } = {}) {
  const { t } = useTranslation()
  const { brand } = useBrand()
  const headerVariant = brand.logo?.headerVariant ?? 'full'
  const logoClass = compact
    ? 'h-6 w-auto max-w-[140px] object-contain'
    : 'h-10 w-auto max-w-[180px] object-contain'
  const frameClass = compact ? 'p-1' : 'm-1 p-2'

  // A sub-brand may present its own identity without the GWDG service family.
  if (brand.services === false) {
    return (
      <div className={`${frameClass} inline-flex items-center`} aria-label={brand.name}>
        <BrandLogo variant={headerVariant} className={logoClass} alt={brand.logo?.alt || brand.name} />
      </div>
    )
  }

  return (
    <Popover className="relative">
      <PopoverButton
        aria-label={t('ai_services.open')}
        data-guide="ai-services"
        className={`${frameClass} inline-flex cursor-pointer items-center rounded-xl transition-colors duration-150 hover:bg-base-300/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50`}
      >
        <BrandLogo variant={headerVariant} className={logoClass} alt={brand.logo?.alt || brand.name} />
      </PopoverButton>

      <PopoverPanel
        anchor={{ to: 'bottom start', gap: 8, padding: 12 }}
        transition
        className="z-[997] w-80 rounded-2xl border border-base-300 bg-base-100 p-1.5 shadow-lg transition duration-150 ease-out data-[closed]:-translate-y-1 data-[closed]:opacity-0"
      >
        <p className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-base-content/50">
          {t('ai_services.title')}
        </p>
        <nav className="flex flex-col">
          {items
            .filter((item) => !item.enabled || item.enabled())
            .map(({ id, href, Icon }) => (
              <a
                key={id}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 rounded-xl px-2.5 py-2 outline-none transition-colors hover:bg-base-200 focus-visible:bg-base-200"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-base-200 text-base-content/70 transition-colors group-hover:bg-base-300/70">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-base-content">
                    {t(`ai_services.${id}`)}
                  </span>
                  <span className="block text-xs leading-snug text-base-content/55">
                    {t(`ai_services.${id}_desc`)}
                  </span>
                </span>
                <ExternalLink
                  className="h-3.5 w-3.5 shrink-0 text-base-content/30 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  aria-hidden="true"
                />
              </a>
            ))}
        </nav>
      </PopoverPanel>
    </Popover>
  )
}
