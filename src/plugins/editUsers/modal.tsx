/*
 * Plexcord, a modification for Discord's desktop app
 * Copyright (c) 2024 Vendicated and contributors
 * Copyright (c) 2026 MutanPlex
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { plugin, t } from "@api/i18n";
import { Heading } from "@components/Heading";
import { Button, Divider, ErrorBoundary, Flex, FormSwitch, Paragraph } from "@components/index";
import { RenderModalProps, User } from "@plexcord/discord-types";
import { classNameFactory } from "@utils/css";
import { saveFile } from "@utils/web";
import { extractAndLoadChunksLazy } from "@webpack";
import { ColorPicker, DisplayProfileUtils, IconUtils, Modal, NavigationRouter, openModalLazy, Select, showToast, TabBar, TextInput, useEffect, useLayoutEffect, useRef, useState } from "@webpack/common";

import { CosmeticsEditor } from "./cosmetics";
import { emptyOverride, getUserOverride, hasFlag, logger, OverrideFlags, saveUserOverride, UserOverride, UserTag } from "./data";
import { exportImages, getImages, ImageChanges, ImageKind, imageTypes, importImages, saveImageChanges, UserImages, validateImage } from "./images";

const cl = classNameFactory("pc-editUsers-");
const requireColorPicker = extractAndLoadChunksLazy(['type:"USER_SETTINGS_MODAL_OPEN"']);

const tabs = [
    { id: "name", label: () => t(plugin.editUsers.tab.name) },
    { id: "avatar", label: () => t(plugin.editUsers.tab.avatar) },
    { id: "banner", label: () => t(plugin.editUsers.tab.banner) },
    { id: "profile", label: () => t(plugin.editUsers.tab.profile) },
] as const;

type Tab = typeof tabs[number]["id"];

const guildOptions = {
    name: [OverrideFlags.DisableNicks, OverrideFlags.PreferServerNicks, () => [t(plugin.editUsers.guild.hideNicknames), t(plugin.editUsers.guild.preferNicknames)]],
    avatar: [OverrideFlags.DisableServerAvatars, OverrideFlags.KeepServerAvatar, () => [t(plugin.editUsers.guild.hideAvatars), t(plugin.editUsers.guild.preferAvatars)]],
    banner: [OverrideFlags.DisableServerBanners, OverrideFlags.KeepServerBanner, () => [t(plugin.editUsers.guild.hideBanners), t(plugin.editUsers.guild.preferBanners)]],
} as const;

const tagOptions = [
    { label: () => t(plugin.editUsers.tag.default), value: "" },
    { label: () => t(plugin.editUsers.tag.app), value: "BOT" },
    { label: () => t(plugin.editUsers.tag.official), value: "OFFICIAL" },
    { label: () => t(plugin.editUsers.tag.server), value: "SERVER" },
    { label: () => t(plugin.editUsers.tag.originalPoster), value: "ORIGINAL_POSTER" },
    { label: () => t(plugin.editUsers.tag.hide), value: "NONE" },
] satisfies { label: () => string; value: UserTag; }[];

function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}

function FileButton({ label, accept, disabled, onSelect }: {
    label: string;
    accept: string;
    disabled?: boolean;
    onSelect(file: File): void;
}) {
    const input = useRef<HTMLInputElement>(null);
    return (
        <>
            <Button variant="secondary" disabled={disabled} onClick={() => input.current?.click()}>
                {label}
            </Button>
            <input
                ref={input}
                type="file"
                accept={accept}
                hidden
                onChange={({ currentTarget }) => {
                    const file = currentTarget.files?.[0];
                    currentTarget.value = "";
                    if (file) {
                        onSelect(file);
                    }
                }}
            />
        </>
    );
}

function ColorField({ label, value, disabled, onChange }: {
    label: string;
    value: string;
    disabled: boolean;
    onChange(value: string): void;
}) {
    const parsed = value ? Number.parseInt(value, 16) : null;
    const color = parsed != null && !Number.isNaN(parsed) ? parsed : null;

    return (
        <section className={cl("section")}>
            <Heading>{label}</Heading>
            <div className={cl("colourRow")}>
                <div className={cl("colourPicker", disabled && "disabled")}>
                    <ErrorBoundary noop={false}>
                        <ColorPicker
                            color={color}
                            showEyeDropper
                            onChange={next => {
                                if (!disabled && next != null) {
                                    onChange(next.toString(16).padStart(6, "0"));
                                }
                            }}
                        />
                    </ErrorBoundary>
                </div>
                <Paragraph size="sm" className={cl("colourValue", !value && "description")}>
                    {value ? `#${value.toUpperCase()}` : t(plugin.editUsers.tag.default)}
                </Paragraph>
                <Button variant="secondary" disabled={disabled || !value} onClick={() => onChange("")}>
                    {t(plugin.editUsers.modal.resetColour)}
                </Button>
            </div>
        </section>
    );
}

function ImageEditor({ kind, image, url, placeholder, fallbackColor, onFile, onUrl, onReset, disabled }: {
    kind: ImageKind;
    image?: Blob;
    url: string;
    placeholder?: string;
    fallbackColor?: string;
    onFile(file: File): void;
    onUrl(url: string): void;
    onReset(): void;
    disabled: boolean;
}) {
    const [preview, setPreview] = useState<{ blob: Blob; src: string; }>();
    useLayoutEffect(() => {
        if (!image) {
            setPreview(undefined);
            return;
        }
        const src = URL.createObjectURL(image);
        setPreview({ blob: image, src });
        return () => URL.revokeObjectURL(src);
    }, [image]);

    const src = image
        ? (preview?.blob === image ? preview.src : undefined)
        : url.trim() || placeholder;
    const buttons = (
        <Flex gap="8px">
            <FileButton label={t(plugin.editUsers.modal.chooseImage)} accept={imageTypes} disabled={disabled} onSelect={onFile} />
            <Button variant="secondary" disabled={disabled || (!image && !url)} onClick={onReset}>
                {t(plugin.editUsers.modal.resetImage)}
            </Button>
        </Flex>
    );

    return (
        <section className={cl("section")}>
            <Heading>{kind === "avatar" ? t(plugin.editUsers.modal.avatarImage) : t(plugin.editUsers.modal.bannerImage)}</Heading>
            {kind === "avatar" ? (
                <div className={cl("avatarRow")}>
                    {src && <img key={src} src={src} className={cl("preview", "avatar")} alt={t(plugin.editUsers.modal.avatarPreview)} />}
                    {buttons}
                </div>
            ) : (
                <>
                    {src ? (
                        <img key={src} src={src} className={cl("preview", "banner")} alt={t(plugin.editUsers.modal.bannerPreview)} />
                    ) : fallbackColor ? (
                        <div className={cl("preview", "banner")} style={{ backgroundColor: `#${fallbackColor}` }} />
                    ) : null}
                    {buttons}
                </>
            )}
            <TextInput
                aria-label={kind === "avatar" ? t(plugin.editUsers.modal.avatarUrl) : t(plugin.editUsers.modal.bannerUrl)}
                placeholder={kind === "avatar" ? t(plugin.editUsers.modal.avatarUrlPlaceholder) : t(plugin.editUsers.modal.bannerUrlPlaceholder)}
                value={url}
                disabled={disabled || Boolean(image)}
                onChange={onUrl}
            />
        </section>
    );
}

function EditModal({ user, modalProps }: { user: User; modalProps: RenderModalProps; }) {
    const original = useRef(getUserOverride(user.id));
    const [override, setOverride] = useState(() => ({ ...emptyOverride, ...original.current }));
    const [tab, setTab] = useState<Tab>("name");
    const [images, setImages] = useState<UserImages>({});
    const [changes, setChanges] = useState<ImageChanges>({});
    const [busy, setBusy] = useState(true);
    const [error, setError] = useState<{ tab?: Tab; message: string; }>();

    useEffect(() => {
        let closed = false;
        getImages(user.id)
            .then(saved => {
                if (!closed) {
                    setImages(saved ?? {});
                }
            })
            .catch(error => {
                logger.error("Could not load user images", error);
                if (!closed) {
                    setError({ message: errorMessage(error) });
                }
            })
            .finally(() => {
                if (!closed) {
                    setBusy(false);
                }
            });

        return () => { closed = true; };
    }, [user.id]);

    const setField = <K extends keyof UserOverride,>(key: K, value: UserOverride[K]) =>
        setOverride(override => ({ ...override, [key]: value }));

    function toggleFlag(flag: OverrideFlags, enabled: boolean) {
        setOverride(override => ({
            ...override,
            flags: enabled ? override.flags | flag : override.flags & ~flag
        }));
    }

    async function selectImage(kind: ImageKind, file: File) {
        setBusy(true);
        setError(undefined);
        try {
            await validateImage(file);
            setChanges(changes => ({ ...changes, [kind]: file }));
            setField(kind === "avatar" ? "avatarUrl" : "bannerUrl", "");
        } catch (error) {
            setError({ tab: kind, message: errorMessage(error) });
        } finally {
            setBusy(false);
        }
    }

    async function save() {
        const next = { ...override };
        for (const key of ["username", "pronouns", "avatarUrl", "bannerUrl"] as const) {
            next[key] = next[key].trim();
        }

        for (const kind of ["avatar", "banner"] as const) {
            const key = kind === "avatar" ? "avatarUrl" : "bannerUrl";
            const url = next[key];
            if (url && url !== original.current[key] && !/^https?:\/\//i.test(url)) {
                setError({ tab: kind, message: t(plugin.editUsers.error.urlScheme) });
                setTab(kind);
                return false;
            }
        }

        setBusy(true);
        setError(undefined);
        try {
            if (Object.keys(changes).length) {
                await saveImageChanges(new Map([[user.id, changes]]));
            }

            saveUserOverride(user.id, next);
            modalProps.onClose();
            showToast({ text: t(plugin.editUsers.toast.saved), variant: "success" });
            return true;
        } catch (error) {
            logger.error("Could not save user edits", error);
            setError({ message: errorMessage(error) });
            return false;
        } finally {
            setBusy(false);
        }
    }

    function renderTab() {
        switch (tab) {
            case "name":
                return (
                    <>
                        <section className={cl("section")}>
                            <Heading>{t(plugin.editUsers.tab.name)}</Heading>
                            <TextInput
                                aria-label={t(plugin.editUsers.tab.name)}
                                placeholder={user.globalName || user.username}
                                value={override.username}
                                onChange={value => setField("username", value)}
                            />
                        </section>
                        <ColorField
                            label={t(plugin.editUsers.modal.usernameColour)}
                            value={override.usernameColor}
                            disabled={busy}
                            onChange={value => setField("usernameColor", value)}
                        />
                        <FormSwitch
                            title={t(plugin.editUsers.modal.overrideRoleColour)}
                            description={t(plugin.editUsers.modal.overrideRoleColourDescription)}
                            disabled={!override.usernameColor}
                            value={hasFlag(override.flags, OverrideFlags.OverrideRoleColor)}
                            onChange={value => toggleFlag(OverrideFlags.OverrideRoleColor, value)}
                            hideBorder
                        />
                    </>
                );
            case "avatar":
            case "banner": {
                const urlKey = tab === "avatar" ? "avatarUrl" : "bannerUrl";
                const useDefault = tab === "avatar" && hasFlag(override.flags, OverrideFlags.UseDefaultAvatar);
                const image = changes[tab] === null ? undefined : changes[tab] ?? images[tab];
                let placeholder: string | null | undefined;
                if (!original.current[urlKey]) {
                    placeholder = tab === "avatar"
                        ? user.getAvatarURL()
                        : DisplayProfileUtils.getDisplayProfile(user.id)?.getBannerURL({ canAnimate: true, size: 480 });
                }
                return (
                    <>
                        {useDefault ? (
                            <section className={cl("section")}>
                                <Heading>{t(plugin.editUsers.modal.avatarImage)}</Heading>
                                <div className={cl("avatarRow")}>
                                    <img
                                        className={cl("preview", "avatar")}
                                        src={IconUtils.getDefaultAvatarURL(user.id, user.discriminator)}
                                        alt={t(plugin.editUsers.modal.defaultAvatarPreview)}
                                    />
                                    <Paragraph size="sm" className={cl("description")}>
                                        {t(plugin.editUsers.modal.usingDefaultAvatar)}
                                    </Paragraph>
                                </div>
                            </section>
                        ) : (
                            <ImageEditor
                                key={tab}
                                kind={tab}
                                image={image}
                                url={override[urlKey]}
                                placeholder={placeholder ?? undefined}
                                fallbackColor={tab === "banner" ? override.bannerColor : undefined}
                                disabled={busy}
                                onFile={file => selectImage(tab, file)}
                                onUrl={value => setField(urlKey, value)}
                                onReset={() => {
                                    setChanges(changes => ({ ...changes, [tab]: null }));
                                    setField(urlKey, "");
                                    setError(undefined);
                                }}
                            />
                        )}
                        {tab === "avatar" ? (
                            <FormSwitch
                                title={t(plugin.editUsers.modal.useDefaultAvatar)}
                                description={t(plugin.editUsers.modal.useDefaultAvatarDescription)}
                                disabled={busy}
                                value={useDefault}
                                onChange={value => {
                                    toggleFlag(OverrideFlags.UseDefaultAvatar, value);
                                    setError(undefined);
                                }}
                                hideBorder
                            />
                        ) : (
                            <ColorField
                                label={t(plugin.editUsers.modal.bannerColour)}
                                value={override.bannerColor}
                                disabled={busy}
                                onChange={value => setField("bannerColor", value)}
                            />
                        )}
                    </>
                );
            }
            case "profile":
                return (
                    <>
                        <section className={cl("section")}>
                            <Heading>{t(plugin.editUsers.modal.pronouns)}</Heading>
                            <TextInput
                                aria-label={t(plugin.editUsers.modal.pronouns)}
                                placeholder={t(plugin.editUsers.modal.pronounsPlaceholder)}
                                value={override.pronouns}
                                onChange={value => setField("pronouns", value)}
                            />
                        </section>
                        <Divider />
                        <ErrorBoundary noop={false}>
                            <CosmeticsEditor
                                cosmetics={override}
                                onSelect={setField}
                                onError={message => setError(message ? { tab: "profile", message } : undefined)}
                                onOpenShop={async () => {
                                    if (await save()) {
                                        NavigationRouter.transitionTo("/shop");
                                    }
                                }}
                                busy={busy}
                                onBusy={setBusy}
                            />
                        </ErrorBoundary>
                        <Divider />
                        <section className={cl("section")}>
                            <Heading>{t(plugin.editUsers.modal.messageTag)}</Heading>
                            <Select
                                options={tagOptions}
                                serialize={String}
                                select={tag => setField("tag", tag)}
                                isSelected={tag => tag === override.tag}
                                placeholder={t(plugin.editUsers.modal.messageTag)}
                                closeOnSelect
                            />
                        </section>
                    </>
                );
        }
    }

    const guildOption = tab === "profile" ? undefined : guildOptions[tab];
    const [hideLabel, preferLabel] = guildOption?.[2]() ?? [];
    const disableGuildOptions = tab === "avatar" && hasFlag(override.flags, OverrideFlags.UseDefaultAvatar);
    const notice = error && (!error.tab || error.tab === tab)
        ? { message: error.message, type: "critical", role: "alert" }
        : undefined;

    return (
        <Modal
            {...modalProps}
            title={t(plugin.editUsers.modal.title, { username: user.username })}
            size="lg"
            notice={notice}
            input={
                <TabBar
                    type="top"
                    look="brand"
                    className={cl("tabBar")}
                    selectedItem={tab}
                    onItemSelect={setTab}
                >
                    {tabs.map(({ id, label }) => (
                        <TabBar.Item id={id} key={id} className={cl("tab")}>
                            {label()}
                        </TabBar.Item>
                    ))}
                </TabBar>
            }
            actions={[
                {
                    text: t(plugin.editUsers.modal.resetAll),
                    variant: "critical-primary",
                    disabled: busy,
                    onClick: () => {
                        setOverride({ ...emptyOverride });
                        setChanges({ avatar: null, banner: null });
                        setError(undefined);
                    }
                },
                {
                    text: t(plugin.editUsers.modal.save),
                    variant: "primary",
                    disabled: busy,
                    onClick: save
                }
            ]}
        >
            <div className={cl("modal")}>
                {renderTab()}
                {guildOption && (
                    <>
                        <Divider />
                        <div className={cl("switches")}>
                            <FormSwitch
                                title={hideLabel}
                                disabled={disableGuildOptions}
                                value={hasFlag(override.flags, guildOption[0])}
                                onChange={value => toggleFlag(guildOption[0], value)}
                            />
                            <FormSwitch
                                title={preferLabel}
                                disabled={disableGuildOptions || hasFlag(override.flags, guildOption[0])}
                                value={hasFlag(override.flags, guildOption[1])}
                                onChange={value => toggleFlag(guildOption[1], value)}
                                hideBorder
                            />
                        </div>
                    </>
                )}
            </div>
        </Modal>
    );
}

const SafeEditModal = ErrorBoundary.wrap(EditModal, { noop: false });

export function openUserEditModal(user: User) {
    try {
        openModalLazy(async () => {
            await requireColorPicker().catch(error => logger.error("Could not load colour picker", error));
            return modalProps => <SafeEditModal user={user} modalProps={modalProps} />;
        });
    } catch (error) {
        logger.error("Could not open edit modal", error);
    }
}

export function ImageBackup() {
    const [busy, setBusy] = useState(false);

    async function run(action: () => Promise<void>) {
        setBusy(true);
        try {
            await action();
        } catch (error) {
            logger.error("Image backup failed", error);
            showToast({ text: errorMessage(error), variant: "critical" });
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className={cl("backup")}>
            <Paragraph>{t(plugin.editUsers.backup.description)}</Paragraph>
            <Flex>
                <FileButton
                    label={t(plugin.editUsers.backup.import)}
                    accept=".json,application/json"
                    disabled={busy}
                    onSelect={file => run(async () => {
                        const count = await importImages(file);
                        showToast({ text: count === 1 ? t(plugin.editUsers.backup.importedOne) : t(plugin.editUsers.backup.imported, { count }), variant: "success" });
                    })}
                />
                <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => run(async () => saveFile(await exportImages()))}
                >
                    {t(plugin.editUsers.backup.export)}
                </Button>
            </Flex>
        </div>
    );
}
