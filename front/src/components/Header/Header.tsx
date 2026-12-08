import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { SidePanelOpen, SidePanelClose } from "@carbon/icons-react";

import HamburgerMenu from "./HamburgerMenu";
import BrandHeader from "./BrandHeader";
import LogoContainer from "./LogoContainer";
import AnnouncementNotice from "./AnnouncementNotice";
import ModelSelectorWrapper from "./ModelSelectorWrapper";
import AiServicesMenu from "../Sidebar/AiServicesMenu";
import { useBrand } from "../../config/BrandProvider";
import { localizeBrandValue, withBase } from "../../config/brands";
import { useWindowSize } from "../../hooks/useWindowSize";
import {
  selectShowSidebar,
  toggleSidebar,
} from "../../Redux/reducers/interfaceSettingsSlice";

/**
 * The app header of every page: the brand mark (with the AI services menu),
 * the service family it belongs to, the deployment's notice and a Help link.
 * Below the desktop breakpoint the sidebar is a drawer, so the header leads
 * with the hamburger instead of the panel toggle.
 *
 * The model choice lives in the prompt box on every screen size. The header
 * still mounts the selector headless, because its effect is what replaces a
 * stored model the deployment no longer offers, on every page.
 */
function Header({
  className = "",
  localState,
  setLocalState,
  modelsData,
}: {
  className?: string;
  localState?: any;
  setLocalState?: any;
  modelsData?: any;
  userData?: any;
}) {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const { brand } = useBrand();
  const { isDesktop } = useWindowSize();
  const showSidebar = useSelector(selectShowSidebar);

  // Help prefers the brand's own help file and falls back to its docs.
  const helpUrl = brand?.footer?.help
    ? withBase(localizeBrandValue(brand.footer.help, i18n.language))
    : localizeBrandValue(brand?.links?.docs, i18n.language);
  // The service family only names the GWDG services the brand is part of.
  const showServiceFamily = brand?.services !== false;

  return (
    <>
      <BrandHeader />
      {localState && setLocalState && Array.isArray(modelsData) && (
        <ModelSelectorWrapper
          localState={localState}
          setLocalState={setLocalState}
          modelsData={modelsData as any}
          headless
        />
      )}
      <nav
        className={`${className} relative z-[995] flex h-14 w-full shrink-0 items-center gap-3 border-b border-base-300 bg-base-200 px-2 md:px-4`}
        data-guide="app-header"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {isDesktop ? (
            <button
              type="button"
              onClick={() => dispatch(toggleSidebar())}
              aria-label={t("shell.toggle_sidebar")}
              title={t("shell.toggle_sidebar")}
              className="btn btn-ghost btn-sm btn-square text-base-content/60 hover:text-base-content"
            >
              {showSidebar ? <SidePanelClose size={18} /> : <SidePanelOpen size={18} />}
            </button>
          ) : (
            <HamburgerMenu />
          )}
          <div className="hidden md:flex">
            <AiServicesMenu compact />
          </div>
          <div className="md:hidden">
            <LogoContainer isMobile={true} />
          </div>
          {showServiceFamily && (
            <span className="hidden items-center gap-3 text-sm text-base-content/60 md:flex">
              <span aria-hidden="true" className="h-5 w-px bg-base-300" />
              {t("shell.service_family")}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 md:gap-4">
          <AnnouncementNotice />
          {helpUrl && (
            <a
              href={helpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden text-sm text-base-content/80 transition-colors hover:text-base-content md:inline"
            >
              {t("shell.help")}
            </a>
          )}
        </div>
      </nav>
    </>
  );
}

export default Header;
