/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2025 Vendicated and contributors
 * Copyright (c) 2025 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { t, updater } from "@api/i18n";
import { ConfirmModal } from "@components/ConfirmModal";
import { ErrorCard } from "@components/ErrorCard";
import { getIntlMessage } from "@utils/discord";
import { UpdateLogger } from "@utils/updater";
import { openModal, Parser } from "@webpack/common";

function getErrorMessage(e: any) {
    if (!e?.code || !e.cmd)
        return t(updater.error.tryAgain);

    const { code, path, cmd, stderr } = e;

    if (code === "ENOENT")
        return t(updater.error.command, { path });

    const extra = stderr || t(updater.error.code, { code });

    return t(updater.error.running, { cmd, error: extra });
}

export function runWithDispatch(dispatch: React.Dispatch<React.SetStateAction<boolean>>, action: () => any) {
    return async () => {
        dispatch(true);

        try {
            await action();
        } catch (e: any) {
            UpdateLogger.error(e);

            const err = getErrorMessage(e);

            openModal(props => (
                <ConfirmModal
                    {...props}
                    title={t(updater.error.title)}
                    confirmText={getIntlMessage("OKAY")}
                    variant="primary"
                >
                    <ErrorCard>
                        {err.split("\n").map((line, idx) =>
                            <div key={idx}>{Parser.parse(line)}</div>
                        )}
                    </ErrorCard>
                </ConfirmModal>
            ));
        } finally {
            dispatch(false);
        }
    };
}
