/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2023 Vendicated and contributors
 * Copyright (c) 2025 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { plugin, t } from "@api/i18n";
import { Button } from "@components/Button";
import { Flex } from "@components/Flex";
import { useAuthorizationStore } from "@plugins/decor/lib/stores/AuthorizationStore";
import { useCurrentUserDecorationsStore } from "@plugins/decor/lib/stores/CurrentUserDecorationsStore";
import { useUserDecorAvatarDecoration } from "@plugins/decor/lib/stores/UsersDecorationsStore";
import { cl } from "@plugins/decor/ui";
import { DecorationTilePreview, ProfileEditorSection } from "@plugins/decor/ui/components";
import { openChangeDecorationModal } from "@plugins/decor/ui/modals/ChangeDecorationModal";
import { findComponentByCodeLazy } from "@webpack";
import { useEffect, UserStore } from "@webpack/common";

const CustomizationSection = findComponentByCodeLazy(".DESCRIPTION", "hasBackground:");
const ProfileEditorTile = findComponentByCodeLazy<any>("showOverlayOnHover:", "isHoveringOrFocusing");

export interface DecorSectionProps {
    hideTitle?: boolean;
    hideDivider?: boolean;
    noMargin?: boolean;
}

export default function DecorSection({ hideTitle = false, hideDivider = false, noMargin = false }: DecorSectionProps) {
    const authorization = useAuthorizationStore();
    const { selectedDecoration, select: selectDecoration, fetch: fetchDecorations } = useCurrentUserDecorationsStore();

    useEffect(() => {
        if (authorization.isAuthorized()) fetchDecorations();
    }, [authorization.token]);

    return <CustomizationSection
        title={!hideTitle && t(plugin.decor.name)}
        hasBackground={true}
        hideDivider={hideDivider}
        className={noMargin && cl("section-remove-margin")}
    >
        <Flex gap="4px">
            <Button
                onClick={() => {
                    if (!authorization.isAuthorized()) {
                        authorization.authorize().then(openChangeDecorationModal).catch(() => { });
                    } else openChangeDecorationModal();
                }}
                variant="primary"
                size="small"
            >
                {t(plugin.decor.button.change)}
            </Button>
            {selectedDecoration && authorization.isAuthorized() && <Button
                onClick={() => selectDecoration(null)}
                variant="secondary"
                size={"small"}
            >
                {t(plugin.decor.button.remove)}
            </Button>}
        </Flex>
    </CustomizationSection>;
}

export function DecorProfileEditorSection() {
    const authorization = useAuthorizationStore();
    const { selectedDecoration, select: selectDecoration, fetch: fetchDecorations } = useCurrentUserDecorationsStore();

    useEffect(() => {
        if (authorization.isAuthorized()) {
            fetchDecorations();
        }
    }, [authorization.token]);

    function changeDecoration() {
        if (!authorization.isAuthorized()) {
            authorization.authorize().then(openChangeDecorationModal).catch(() => { });
        } else {
            openChangeDecorationModal();
        }
    }

    const user = UserStore.getCurrentUser();
    const currentDecoration = useUserDecorAvatarDecoration(user);

    function removeDecoration() {
        if (!authorization.isAuthorized()) {
            authorization.authorize().then(() => selectDecoration(null)).catch(() => { });
        } else {
            selectDecoration(null);
        }
    }

    const affordance = currentDecoration != null
        ? { onClick: removeDecoration, type: "remove", accessibleLabel: t(plugin.decor.text.removeDecoration) }
        : "add";

    return (
        <ProfileEditorSection heading={t(plugin.decor.name)}>
            <ProfileEditorTile
                affordance={affordance}
                variant="square"
                onClick={changeDecoration}
                fieldA11yLabel="Decor"
                editButtonA11yLabel={t(plugin.decor.text.changeDecoration)}
                currentValueA11yLabel={selectedDecoration?.alt ?? (currentDecoration != null ? t(plugin.decor.text.decoration) : t(plugin.decor.text.none))}
                aria-haspopup="dialog"
                renderPreview={(isInteracting: boolean) => (
                    <DecorationTilePreview
                        user={user}
                        isEmpty={false}
                        isPreviewingMainProfileFallback={false}
                        hasPendingChange={true}
                        avatarDecorationPreview={currentDecoration}
                        isInteracting={isInteracting}
                    />
                )}
            />
        </ProfileEditorSection>
    );
}
