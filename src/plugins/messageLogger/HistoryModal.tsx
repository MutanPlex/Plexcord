/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2024 Vendicated and contributors
 * Copyright (c) 2025 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { plugin, t } from "@api/i18n";
import ErrorBoundary from "@components/ErrorBoundary";
import { FormSwitch } from "@components/FormSwitch";
import { Margins } from "@components/margins";
import { TooltipContainer } from "@components/TooltipContainer";
import { RenderModalProps } from "@plexcord/discord-types";
import { classNameFactory } from "@utils/css";
import { classes } from "@utils/misc";
import { findCssClassesLazy } from "@webpack";
import { Modal, openModal, TabBar, Timestamp, useState } from "@webpack/common";

import { parseEditContent, settings } from ".";

const CodeContainerClasses = findCssClassesLazy("markup", "codeContainer");
const MiscClasses = findCssClassesLazy("messageContent", "markupRtl");

const cl = classNameFactory("pc-ml-modal-");

export function openHistoryModal(message: any) {
    openModal(props =>
        <ErrorBoundary>
            <HistoryModal
                modalProps={props}
                message={message}
            />
        </ErrorBoundary>
    );
}

export function HistoryModal({ modalProps, message }: { modalProps: RenderModalProps; message: any; }) {
    const [currentTab, setCurrentTab] = useState(message.editHistory.length);
    const [showDiff, setShowDiff] = useState(settings.store.showEditDiffs);
    const timestamps = [message.firstEditTimestamp, ...message.editHistory.map(m => m.timestamp)];
    const contents = [...message.editHistory.map(m => m.content), message.content];

    return (
        <Modal
            {...modalProps}
            size="lg"
            title={t(plugin.messageLogger.modal.edit.title)}
        >
            <FormSwitch title={t(plugin.messageLogger.showDiff)} value={showDiff} onChange={setShowDiff} />
            <TabBar
                type="top"
                look="brand"
                className={classes("pc-settings-tab-bar", cl("tab-bar"))}
                selectedItem={currentTab}
                onItemSelect={setCurrentTab}
            >
                {message.firstEditTimestamp.getTime() !== message.timestamp.getTime() && (
                    <TooltipContainer text={t(plugin.messageLogger.modal.edit.tooltip)}>
                        <TabBar.Item
                            className="pc-settings-tab-bar-item"
                            id={-1}
                            disabled
                        >
                            <Timestamp
                                className={cl("timestamp")}
                                timestamp={message.timestamp}
                                isEdited={true}
                                isInline={false}
                            />
                        </TabBar.Item>
                    </TooltipContainer>
                )}

                {timestamps.map((timestamp, index) => (
                    <TabBar.Item
                        key={index}
                        className="pc-settings-tab-bar-item"
                        id={index}
                    >
                        <Timestamp
                            className={cl("timestamp")}
                            timestamp={timestamp}
                            isEdited={true}
                            isInline={false}
                        />
                    </TabBar.Item>
                ))}
            </TabBar>

            <div className={classes(CodeContainerClasses.markup, MiscClasses.messageContent, Margins.top20)}>
                {parseEditContent(contents[currentTab], message, showDiff ? currentTab === contents.length - 1 ? undefined : contents[contents.length - 1] : undefined)}
            </div>
        </Modal>
    );
}
