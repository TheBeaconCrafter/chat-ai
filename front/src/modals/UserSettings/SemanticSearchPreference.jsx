import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";

import { clearMessageEmbeddings } from "../../db/messageEmbeddings";
import {
  selectSemanticSearch,
  setSemanticSearch,
} from "../../Redux/reducers/userSettingsReducer";
import ProfilePreferenceSwitch from "./ProfilePreferenceSwitch";

/**
 * Opt-in semantic chat search. Message text is sent to the embedding service,
 * so it is off by default; switching it off also drops the local index.
 */
export default function SemanticSearchPreference() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const enabled = useSelector(selectSemanticSearch);

  return (
    <div data-guide="semantic-search-preference">
      <ProfilePreferenceSwitch
        variant="row"
        setting="semantic_search"
        label={t("semantic_search.setting_label")}
        description={t("semantic_search.setting_description")}
        checked={enabled}
        onChange={(checked) => {
          dispatch(setSemanticSearch(checked));
          if (!checked) {
            clearMessageEmbeddings().catch((error) =>
              console.warn("Could not clear the semantic search index:", error),
            );
          }
        }}
      />
    </div>
  );
}
