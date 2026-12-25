
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://mlljhxdqpibzkxldhmez.supabase.co";
const SUPABASE_KEY = "sb_publishable_WTaC55ECAvP2Jq47qDqWWg_vmQf-w7k";

// GIPHY panelinden yenilediğin API anahtarını buraya ekle.
const GIPHY_API_KEY = "VBKRCJL4TjflRUwcUuggzVXn7ca68p8p";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
    }
});

// ======================================================
// HTML ELEMANLARI
// ======================================================

const loginScreen = document.getElementById("loginScreen");
const chatScreen = document.getElementById("chatScreen");
const mobileBackButton = document.getElementById("mobileBackButton");

const usernameInput = document.getElementById("usernameInput");
const loginButton = document.getElementById("loginButton");
const currentUsername = document.getElementById("currentUsername");

const inviteCode = document.getElementById("inviteCode");
const connectButton = document.getElementById("connectButton");

const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");

const replyPreview = document.getElementById("replyPreview");
const replyPreviewName = document.getElementById("replyPreviewName");
const replyPreviewText = document.getElementById("replyPreviewText");
const cancelReplyButton = document.getElementById("cancelReplyButton");

const stickerButton = document.getElementById("stickerButton");
const stickerPanel = document.getElementById("stickerPanel");
const stickerGrid = document.getElementById("stickerGrid");
const closeStickerPanel = document.getElementById("closeStickerPanel");
const uploadStickerButton = document.getElementById("uploadStickerButton");
const stickerFileInput = document.getElementById("stickerFileInput");
const stickerSearchInput = document.getElementById("stickerSearchInput");
const stickerSearchButton = document.getElementById("stickerSearchButton");
const stickerSearchResults = document.getElementById("stickerSearchResults");

const gifButton = document.getElementById("gifButton");
const gifPanel = document.getElementById("gifPanel");
const closeGifPanel = document.getElementById("closeGifPanel");
const gifSearchInput = document.getElementById("gifSearchInput");
const gifSearchButton = document.getElementById("gifSearchButton");
const gifResults = document.getElementById("gifResults");
const gifAttribution = document.getElementById("gifAttribution");

const enableNotificationsButton =
    document.getElementById("enableNotificationsButton");

const messages = document.getElementById("messages");

const conversationPlaceholder =
    document.querySelector(".conversation-placeholder");

const chatHeaderTitle =
    document.querySelector(".chat-contact h2");

const chatHeaderSubtitle =
    document.querySelector(".chat-contact p");

// ======================================================
// UYGULAMA DEĞİŞKENLERİ
// ======================================================

let currentUserId = null;
let currentConversationId = null;
let selectedReplyMessage = null;

let realtimeChannel = null;
let notificationChannel = null;

let username = "";
let chatUsernames = {};
let conversations = [];

let authReady = false;
let currentInviteCode = "";
let profileCreatedAt = null;

let gifSearchRequestId = 0;
let stickerSearchRequestId = 0;

let lastConversationRefresh = 0;

// ======================================================
// YANIT SİSTEMİ
// ======================================================

function getMessagePreviewText(message) {
    if (!message) return "Mesaj";

    if (message.message_type === "gif") {
        return "GIF";
    }

    if (message.message_type === "sticker") {
        if (message.gif_url) return "Sticker";
        if (message.sticker_url) return "Sticker";
        return message.body || "Sticker";
    }

    return message.body || "Mesaj";
}

function startReply(message) {
    if (!message || !replyPreview) return;

    if (
        message.conversation_id &&
        message.conversation_id !== currentConversationId
    ) {
        return;
    }

    selectedReplyMessage = message;

    const senderName =
        message.sender_id === currentUserId
            ? "Sen"
            : chatUsernames[message.sender_id] || "Kullanıcı";

    if (replyPreviewName) {
        replyPreviewName.textContent = senderName;
    }

    if (replyPreviewText) {
        replyPreviewText.textContent = getMessagePreviewText(message);
    }

    replyPreview.hidden = false;
    messageInput?.focus();
}

function clearReply() {
    selectedReplyMessage = null;

    if (replyPreview) {
        replyPreview.hidden = true;
    }

    if (replyPreviewName) {
        replyPreviewName.textContent = "Yanıtlanan mesaj";
    }

    if (replyPreviewText) {
        replyPreviewText.textContent = "";
    }
}

cancelReplyButton?.addEventListener("click", clearReply);

// ======================================================
// YANIT GÖRSELİ VE ETKİLEŞİMLERİ
// ======================================================

const replyStyle = document.createElement("style");

replyStyle.textContent = `
    .reply-highlight {
        outline: 2px solid #d8b4fe !important;
        box-shadow:
            0 0 0 5px rgba(155,108,255,0.22),
            0 0 22px rgba(155,108,255,0.55) !important;
        transition: box-shadow 0.2s ease;
    }

    .message-reply-card:active {
        opacity: 0.75;
    }
`;

document.head.appendChild(replyStyle);

function highlightOriginalMessage(messageId) {
    if (!messages || !messageId) return;

    const target = [...messages.querySelectorAll("[data-message-id]")]
        .find(element => element.dataset.messageId === messageId);

    if (!target) {
        console.warn(
            "Yanıtlanan mesaj ekranda bulunamadı. Mesaj geçmişte olabilir."
        );
        return;
    }

    target.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    target.classList.remove("reply-highlight");
    void target.offsetWidth;
    target.classList.add("reply-highlight");

    setTimeout(() => {
        target.classList.remove("reply-highlight");
    }, 1800);
}

function createReplyCard(parentMessage) {
    const card = document.createElement("button");

    card.type = "button";
    card.className = "message-reply-card";

    const name = document.createElement("strong");

    name.textContent =
        parentMessage.sender_id === currentUserId
            ? "Sen"
            : chatUsernames[parentMessage.sender_id] || "Kullanıcı";

    const preview = document.createElement("span");
    preview.textContent = getMessagePreviewText(parentMessage);

    card.append(name, preview);

    Object.assign(card.style, {
        display: "flex",
        flexDirection: "column",
        gap: "3px",
        width: "100%",
        padding: "7px 10px",
        marginBottom: "8px",
        border: "none",
        borderLeft: "3px solid #c6a8ff",
        borderRadius: "5px",
        background: "rgba(0,0,0,0.20)",
        color: "#ffffff",
        textAlign: "left",
        cursor: "pointer",
        fontSize: "12px",
        overflow: "hidden"
    });

    Object.assign(name.style, {
        fontWeight: "700"
    });

    Object.assign(preview.style, {
        opacity: "0.85",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap"
    });

    card.addEventListener("click", event => {
        event.stopPropagation();
        highlightOriginalMessage(parentMessage.id);
    });

    return card;
}

function attachReplyGestures(element, item) {
    let startX = 0;
    let startY = 0;

    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    // Masaüstü çift tıklama
    element.addEventListener("dblclick", event => {
        if (event.target.closest("button, a")) return;

        startReply(item);
    });

    element.addEventListener("pointerdown", event => {
        if (event.target.closest("button, a")) return;

        startX = event.clientX;
        startY = event.clientY;
    });

    element.addEventListener("pointerup", event => {
        if (event.target.closest("button, a")) return;

        const deltaX = event.clientX - startX;
        const deltaY = event.clientY - startY;

        // Sağa veya sola kaydırarak yanıtla
        if (
            Math.abs(deltaX) > 65 &&
            Math.abs(deltaX) > Math.abs(deltaY) * 1.3
        ) {
            startReply(item);
            lastTapTime = 0;
            return;
        }

        // Kaydırma hareketi çift dokunma sayılmasın
        if (
            Math.abs(deltaX) > 10 ||
            Math.abs(deltaY) > 10
        ) {
            return;
        }

        // Çift dokunma yalnızca dokunmatik cihazlarda çalışsın.
        // Masaüstünde çift tıklama yukarıdaki dblclick ile çalışır.
        if (event.pointerType !== "touch") return;

        const now = Date.now();

        if (
            now - lastTapTime < 350 &&
            Math.abs(event.clientX - lastTapX) < 35 &&
            Math.abs(event.clientY - lastTapY) < 35
        ) {
            startReply(item);
            lastTapTime = 0;
        } else {
            lastTapTime = now;
            lastTapX = event.clientX;
            lastTapY = event.clientY;
        }
    });
}

// ======================================================
// HESAP YÖNETİMİ ELEMANLARI
// ======================================================

const profileButton = document.getElementById("profileButton");
const accountModal = document.getElementById("accountModal");
const accountInviteLink = document.getElementById("accountInviteLink");
const copyInviteLinkButton = document.getElementById("copyInviteLinkButton");
const closeAccountModal = document.getElementById("closeAccountModal");
const accountAvatar = document.getElementById("accountAvatar");
const accountUsername = document.getElementById("accountUsername");
const accountId = document.getElementById("accountId");
const accountInviteCode = document.getElementById("accountInviteCode");
const accountCreatedAt = document.getElementById("accountCreatedAt");
const newUsernameInput = document.getElementById("newUsernameInput");
const saveUsernameButton = document.getElementById("saveUsernameButton");
const copyAccountIdButton = document.getElementById("copyAccountIdButton");
const copyInviteCodeButton = document.getElementById("copyInviteCodeButton");

if (accountModal) {
    document.body.appendChild(accountModal);
    accountModal.style.zIndex = "99999";
    accountModal.style.position = "fixed";
    accountModal.style.inset = "0";
}

// ======================================================
// PROFİL AVATARI
// ======================================================

function updateProfileAvatar(name) {
    const avatar = document.getElementById("profileAvatar");

    if (avatar) {
        avatar.textContent = name
            ? name.charAt(0).toUpperCase()
            : "?";
    }
}

// ======================================================
// BOŞ SOHBET EKRANI
// ======================================================

function showEmptyChat() {
    clearReply();

    if (messages) {
        messages.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">✦</div>
                <h3>Konuşmaya başla</h3>
                <p>Davet koduyla yeni bir sohbet başlat.</p>
            </div>
        `;
    }

    if (chatHeaderTitle) {
        chatHeaderTitle.textContent = "raise chat";
    }

    if (chatHeaderSubtitle) {
        chatHeaderSubtitle.textContent = "Özel sohbet alanın";
    }

    if (stickerPanel) stickerPanel.hidden = true;
    if (gifPanel) gifPanel.hidden = true;
}

// ======================================================
// DAVET BAĞLANTISI
// ======================================================

function generateInviteLink() {
    if (!currentInviteCode) return "";

    const url = new URL(window.location.href);

    url.search = "";
    url.hash = "";

    url.searchParams.set("invite", currentInviteCode);

    return url.toString();
}

// ======================================================
// HESAP PENCERESİ
// ======================================================

function updateAccountModalInfo() {
    if (accountAvatar) {
        accountAvatar.textContent = username
            ? username.charAt(0).toUpperCase()
            : "?";
    }

    if (accountUsername) {
        accountUsername.textContent = username || "Kullanıcı";
    }

    if (accountId) {
        accountId.textContent = currentUserId || "-";
    }

    if (accountInviteCode) {
        accountInviteCode.textContent = currentInviteCode || "-";
    }

    if (accountCreatedAt) {
        if (profileCreatedAt) {
            const date = new Date(profileCreatedAt);

            accountCreatedAt.textContent = Number.isNaN(date.getTime())
                ? "Bilinmiyor"
                : date.toLocaleDateString("tr-TR", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric"
                });
        } else {
            accountCreatedAt.textContent = "Bilinmiyor";
        }
    }

    if (newUsernameInput) {
        newUsernameInput.value = username || "";
    }

    if (accountInviteLink) {
        accountInviteLink.textContent =
            generateInviteLink() || "Henüz oluşturulmadı";
    }
}

function openAccountModal() {
    if (!currentUserId || !accountModal) return;

    updateAccountModalInfo();

    accountModal.hidden = false;
    accountModal.style.display = "flex";

    document.body.classList.add("modal-open");
}

function closeAccountWindow() {
    if (accountModal) {
        accountModal.hidden = true;
        accountModal.style.display = "none";
    }

    document.body.classList.remove("modal-open");
}

async function copyAccountValue(value, label) {
    if (!value) {
        alert("Kopyalanacak bilgi bulunamadı.");
        return;
    }

    try {
        await navigator.clipboard.writeText(value);
        alert(label + " kopyalandı.");
    } catch (error) {
        console.error("Kopyalama hatası:", error);
        alert("Kopyalama başarısız. Bilgiyi seçip elle kopyalayabilirsin.");
    }
}

// ======================================================
// KULLANICI ADINI DEĞİŞTİR
// ======================================================

async function saveUsername() {
    const requestedUsername = newUsernameInput?.value.trim() || "";

    if (
        requestedUsername.length < 3 ||
        requestedUsername.length > 24
    ) {
        alert("Kullanıcı adı 3-24 karakter arasında olmalı.");
        return;
    }

    if (requestedUsername === username) {
        alert("Yeni kullanıcı adı mevcut kullanıcı adınla aynı.");
        return;
    }

    if (saveUsernameButton) {
        saveUsernameButton.disabled = true;
        saveUsernameButton.textContent = "Kaydediliyor...";
    }

    try {
        const { data, error } = await supabase.rpc(
            "update_my_username",
            { p_username: requestedUsername }
        );

        if (error) throw error;

        username = typeof data === "string"
            ? data
            : requestedUsername;

        if (currentUsername) {
            currentUsername.textContent = username;
        }

        updateProfileAvatar(username);
        updateAccountModalInfo();

        if (currentConversationId) {
            await showMessages();
        }

        await loadConversations();
        updateAccountModalInfo();

        alert("Kullanıcı adın güncellendi.");
    } catch (error) {
        console.error("Kullanıcı adı güncelleme hatası:", error);
        alert("Kullanıcı adı güncellenemedi: " + error.message);
    } finally {
        if (saveUsernameButton) {
            saveUsernameButton.disabled = false;
            saveUsernameButton.textContent = "Değişiklikleri kaydet";
        }
    }
}

// HESAP OLAYLARI

profileButton?.addEventListener("click", openAccountModal);
closeAccountModal?.addEventListener("click", closeAccountWindow);

accountModal?.addEventListener("click", event => {
    if (event.target === accountModal) {
        closeAccountWindow();
    }
});

document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;

    if (accountModal && !accountModal.hidden) {
        closeAccountWindow();
    }

    if (stickerPanel && !stickerPanel.hidden) {
        stickerPanel.hidden = true;
    }

    if (gifPanel && !gifPanel.hidden) {
        gifPanel.hidden = true;
    }
});

copyAccountIdButton?.addEventListener("click", () => {
    copyAccountValue(currentUserId, "Hesap kimliği");
});

copyInviteCodeButton?.addEventListener("click", () => {
    copyAccountValue(currentInviteCode, "Davet kodu");
});

copyInviteLinkButton?.addEventListener("click", () => {
    const link = generateInviteLink();

    if (!link) {
        alert("Davet bağlantısı oluşturulamadı.");
        return;
    }

    copyAccountValue(link, "Davet bağlantısı");
});

saveUsernameButton?.addEventListener("click", saveUsername);

newUsernameInput?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        saveUsername();
    }
});

// ======================================================
// STICKER SİSTEMİ
// ======================================================

const stickerCategories = {
    "Yüzler": [
        "😀", "😃", "😄", "😁", "😂", "🤣",
        "🥹", "😊", "😍", "🥰", "😘", "😎",
        "🤩", "🥳", "😜", "🤪", "😭", "😡",
        "🤔", "🙄", "😴", "🤗", "🫡", "🤯"
    ],
    "Tepkiler": [
        "👍", "👎", "👏", "🙌", "🤝", "👌",
        "✌️", "🤞", "🫶", "💪", "🙏", "🫰",
        "🤌", "👀", "💀", "🗿", "🔥", "💯",
        "✨", "⭐"
    ],
    "Kalpler": [
        "❤️", "🧡", "💛", "💚", "💙", "💜",
        "🖤", "🤍", "🤎", "💖", "💗", "💓",
        "💞", "💕", "💘", "💝"
    ],
    "Eğlence": [
        "🎉", "🎊", "🥂", "🎂", "🎁", "🎈",
        "🎮", "🎯", "🚀", "⚡", "🌈", "☀️",
        "🌙", "🍀", "🐱", "🐼", "🐸", "🦊",
        "🐻", "🐧"
    ]
};

let activeStickerCategory = "Yüzler";

function renderStickerPanel() {
    if (!stickerGrid) return;

    stickerGrid.innerHTML = "";

    const categoryBar = document.createElement("div");
    categoryBar.className = "sticker-categories";

    Object.keys(stickerCategories).forEach(category => {
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = category;

        Object.assign(button.style, {
            padding: "7px 10px",
            margin: "0 4px 8px 0",
            border: "1px solid #49345f",
            borderRadius: "8px",
            background: activeStickerCategory === category
                ? "#713fc4"
                : "#211a2d",
            color: "#ffffff",
            cursor: "pointer",
            fontSize: "12px"
        });

        button.addEventListener("click", () => {
            activeStickerCategory = category;
            renderStickerPanel();
        });

        categoryBar.appendChild(button);
    });

    stickerGrid.appendChild(categoryBar);

    const stickerItems = document.createElement("div");
    stickerItems.className = "sticker-items";

    Object.assign(stickerItems.style, {
        display: "grid",
        gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
        gap: "8px"
    });

    stickerCategories[activeStickerCategory].forEach(emoji => {
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = emoji;
        button.title = "Sticker gönder";

        Object.assign(button.style, {
            minHeight: "52px",
            border: "1px solid #49345f",
            borderRadius: "10px",
            background: "#211a2d",
            color: "#ffffff",
            fontSize: "27px",
            cursor: "pointer"
        });

        button.addEventListener("click", async () => {
            await sendSticker(emoji);
        });

        stickerItems.appendChild(button);
    });

    stickerGrid.appendChild(stickerItems);
}

stickerButton?.addEventListener("click", () => {
    if (!currentConversationId) {
        alert("Önce bir sohbet açmalısın.");
        return;
    }

    if (gifPanel) {
        gifPanel.hidden = true;
    }

    stickerPanel.hidden = !stickerPanel.hidden;

    if (!stickerPanel.hidden) {
        renderStickerPanel();
    }
});

closeStickerPanel?.addEventListener("click", () => {
    if (stickerPanel) {
        stickerPanel.hidden = true;
    }
});

stickerSearchButton?.addEventListener("click", searchStickers);

stickerSearchInput?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        event.preventDefault();
        searchStickers();
    }
});

// ======================================================
// EMOJI STICKER GÖNDER
// ======================================================

async function sendSticker(emoji) {
    if (!currentUserId || !currentConversationId) {
        alert("Önce bir sohbete bağlanmalısın.");
        return;
    }

    const conversationId = currentConversationId;
    const replyId = selectedReplyMessage?.id || null;

    try {
        const { error } = await supabase
            .from("messages")
            .insert({
                conversation_id: conversationId,
                sender_id: currentUserId,
                body: emoji,
                message_type: "sticker",
                sticker_url: null,
                reply_to_id: replyId
            });

        if (error) throw error;

        if (selectedReplyMessage?.id === replyId) {
            clearReply();
        }

        if (stickerPanel) {
            stickerPanel.hidden = true;
        }

        if (currentConversationId === conversationId) {
            await showMessages();
        }

        await loadConversations();
    } catch (error) {
        console.error("Sticker gönderme hatası:", error);
        alert("Sticker gönderilemedi: " + error.message);
    }
}

// ======================================================
// ÖZEL STICKER YÜKLEME
// ======================================================

uploadStickerButton?.addEventListener("click", () => {
    if (!currentConversationId) {
        alert("Önce bir sohbet açmalısın.");
        return;
    }

    stickerFileInput?.click();
});

stickerFileInput?.addEventListener("change", async () => {
    const file = stickerFileInput.files?.[0];

    if (!file) return;

    await uploadCustomSticker(file);
    stickerFileInput.value = "";
});

async function uploadCustomSticker(file) {
    if (!currentUserId || !currentConversationId) {
        alert("Önce bir sohbete bağlanmalısın.");
        return;
    }

    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif"
    ];

    if (!allowedTypes.includes(file.type)) {
        alert("Yalnızca PNG, JPG, WEBP veya GIF görselleri yükleyebilirsin.");
        return;
    }

    if (file.size > 2 * 1024 * 1024) {
        alert("Sticker dosyası en fazla 2 MB olabilir.");
        return;
    }

    if (file.size === 0) {
        alert("Boş bir dosya yüklenemez.");
        return;
    }

    const conversationId = currentConversationId;
    const replyId = selectedReplyMessage?.id || null;

    if (uploadStickerButton) {
        uploadStickerButton.disabled = true;
        uploadStickerButton.textContent = "Yükleniyor...";
    }

    let uploadedFileName = null;

    try {
        const extensionMap = {
            "image/png": "png",
            "image/jpeg": "jpg",
            "image/webp": "webp",
            "image/gif": "gif"
        };

        const fileName =
            currentUserId + "/" +
            crypto.randomUUID() + "." +
            extensionMap[file.type];

        uploadedFileName = fileName;

        const { error: uploadError } = await supabase
            .storage
            .from("stickers")
            .upload(fileName, file, {
                contentType: file.type,
                upsert: false
            });

        if (uploadError) throw uploadError;

        const { error: messageError } = await supabase
            .from("messages")
            .insert({
                conversation_id: conversationId,
                sender_id: currentUserId,
                body: "Sticker gönderdi",
                message_type: "sticker",
                sticker_url: fileName,
                reply_to_id: replyId
            });

        if (messageError) throw messageError;

        uploadedFileName = null;

        if (selectedReplyMessage?.id === replyId) {
            clearReply();
        }

        if (stickerPanel) {
            stickerPanel.hidden = true;
        }

        if (currentConversationId === conversationId) {
            await showMessages();
        }

        await loadConversations();

    } catch (error) {
        if (uploadedFileName) {
            await supabase
                .storage
                .from("stickers")
                .remove([uploadedFileName]);
        }

        console.error("Özel sticker yükleme hatası:", error);
        alert("Sticker yüklenemedi: " + error.message);
    } finally {
        if (uploadStickerButton) {
            uploadStickerButton.disabled = false;
            uploadStickerButton.textContent = "＋ Kendi stickerını yükle";
        }
    }
}

// ======================================================
// GIPHY STICKER ARAMA
// ======================================================

function showStickerSearchMessage(text) {
    if (!stickerSearchResults) return;

    stickerSearchResults.innerHTML = "";

    const message = document.createElement("p");
    message.className = "gif-empty-message";
    message.textContent = text;

    stickerSearchResults.appendChild(message);
}

function renderStickerSearchResults(results) {
    if (!stickerSearchResults) return;

    stickerSearchResults.innerHTML = "";

    if (!results.length) {
        showStickerSearchMessage("Bu aramayla eşleşen sticker bulunamadı.");
        return;
    }

    results.forEach(sticker => {
        if (!sticker.url) return;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "gif-result-button";
        button.title = sticker.title || "Sticker gönder";

        const image = document.createElement("img");
        image.src = sticker.url;
        image.alt = sticker.title || "Sticker";
        image.loading = "lazy";

        image.onerror = () => {
            button.remove();

            if (!stickerSearchResults.children.length) {
                showStickerSearchMessage("Sticker önizlemeleri yüklenemedi.");
            }
        };

        button.appendChild(image);

        button.addEventListener("click", async () => {
            button.disabled = true;
            await sendOnlineSticker(sticker);
            button.disabled = false;
        });

        stickerSearchResults.appendChild(button);
    });

    if (!stickerSearchResults.children.length) {
        showStickerSearchMessage("Sticker önizlemeleri yüklenemedi.");
    }
}

async function searchStickers() {
    if (!stickerSearchInput || !stickerSearchButton || !stickerSearchResults) {
        console.error("Sticker arama HTML elemanları bulunamadı.");
        return;
    }

    const searchTerm = stickerSearchInput.value.trim();

    if (!searchTerm) {
        showStickerSearchMessage("Aramak istediğin stickerı yaz.");
        stickerSearchInput.focus();
        return;
    }

    if (
        !GIPHY_API_KEY ||
        GIPHY_API_KEY === "YENI_GIPHY_API_ANAHTARINI_BURAYA_YAZ"
    ) {
        showStickerSearchMessage("GIPHY API anahtarı eklenmemiş.");
        return;
    }

    const requestId = ++stickerSearchRequestId;

    stickerSearchButton.disabled = true;
    showStickerSearchMessage("Stickerlar aranıyor...");

    try {
        const params = new URLSearchParams({
            api_key: GIPHY_API_KEY,
            q: searchTerm,
            limit: "25",
            offset: "0",
            rating: "pg-13",
            lang: "tr"
        });

        const response = await fetch(
            `https://api.giphy.com/v1/stickers/search?${params}`
        );

        if (!response.ok) {
            throw new Error(`GIPHY API hatası: ${response.status}`);
        }

        const data = await response.json();

        if (requestId !== stickerSearchRequestId) return;

        if (!Array.isArray(data.data)) {
            throw new Error("GIPHY geçerli bir sonuç döndürmedi.");
        }

        const results = data.data.map(sticker => ({
            url:
                sticker.images?.fixed_height?.url ||
                sticker.images?.fixed_width?.url ||
                sticker.images?.original?.url ||
                null,
            sourceUrl: sticker.url || "",
            title: sticker.title || "Sticker"
        })).filter(sticker => sticker.url);

        renderStickerSearchResults(results);

    } catch (error) {
        console.error("Sticker arama hatası:", error);

        if (requestId === stickerSearchRequestId) {
            showStickerSearchMessage(
                "Stickerlar yüklenemedi. API anahtarını veya internet bağlantını kontrol et."
            );
        }
    } finally {
        if (requestId === stickerSearchRequestId) {
            stickerSearchButton.disabled = false;
        }
    }
}

// ======================================================
// ÇEVRİM İÇİ STICKER GÖNDER
// ======================================================

async function sendOnlineSticker(sticker) {
    if (!currentUserId || !currentConversationId) {
        alert("Önce bir sohbete bağlanmalısın.");
        return;
    }

    if (!sticker?.url) {
        alert("Sticker bağlantısı bulunamadı.");
        return;
    }

    const conversationId = currentConversationId;
    const replyId = selectedReplyMessage?.id || null;

    try {
        const { error } = await supabase
            .from("messages")
            .insert({
                conversation_id: conversationId,
                sender_id: currentUserId,
                body: "Sticker gönderdi",
                message_type: "sticker",
                sticker_url: null,
                gif_url: sticker.url,
                gif_source_url: sticker.sourceUrl || null,
                reply_to_id: replyId
            });

        if (error) throw error;

        if (selectedReplyMessage?.id === replyId) {
            clearReply();
        }

        if (stickerPanel) {
            stickerPanel.hidden = true;
        }

        if (currentConversationId === conversationId) {
            await showMessages();
        }

        await loadConversations();

    } catch (error) {
        console.error("Çevrim içi sticker gönderme hatası:", error);
        alert("Sticker gönderilemedi: " + error.message);
    }
}

// ======================================================
// GIPHY GIF ARAMA VE GÖNDERME
// ======================================================

function showGifMessage(text) {
    if (!gifResults) return;

    gifResults.innerHTML = "";

    const message = document.createElement("p");
    message.className = "gif-empty-message";
    message.textContent = text;

    gifResults.appendChild(message);
}

function renderGifResults(results) {
    if (!gifResults) return;

    gifResults.innerHTML = "";

    if (!results.length) {
        showGifMessage("Bu aramayla eşleşen GIF bulunamadı.");
        return;
    }

    results.forEach(result => {
        if (!result.url) return;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "gif-result-button";
        button.title = result.title || "GIF gönder";

        const image = document.createElement("img");
        image.src = result.url;
        image.alt = result.title || "GIF sonucu";
        image.loading = "lazy";

        image.onerror = () => {
            button.remove();

            if (!gifResults.children.length) {
                showGifMessage("GIF önizlemeleri yüklenemedi.");
            }
        };

        button.appendChild(image);

        button.addEventListener("click", async () => {
            button.disabled = true;

            await sendGif({
                url: result.url,
                sourceUrl: result.sourceUrl || "",
                title: result.title || "GIF"
            });

            button.disabled = false;
        });

        gifResults.appendChild(button);
    });

    if (!gifResults.children.length) {
        showGifMessage("GIF önizlemeleri yüklenemedi.");
    }
}

async function searchGifs() {
    if (!gifSearchInput || !gifSearchButton || !gifResults) {
        console.error("GIF arama HTML elemanları bulunamadı.");
        return;
    }

    const searchTerm = gifSearchInput.value.trim();

    if (!searchTerm) {
        showGifMessage("Aramak istediğin GIF'i yaz.");
        gifSearchInput.focus();
        return;
    }

    if (
        !GIPHY_API_KEY ||
        GIPHY_API_KEY === "YENI_GIPHY_API_ANAHTARINI_BURAYA_YAZ"
    ) {
        showGifMessage("GIPHY API anahtarı eklenmemiş.");
        return;
    }

    const requestId = ++gifSearchRequestId;

    gifSearchButton.disabled = true;
    showGifMessage("GIF'ler aranıyor...");

    try {
        const params = new URLSearchParams({
            api_key: GIPHY_API_KEY,
            q: searchTerm,
            limit: "25",
            offset: "0",
            rating: "pg-13",
            lang: "tr"
        });

        const response = await fetch(
            `https://api.giphy.com/v1/gifs/search?${params}`
        );

        if (!response.ok) {
            throw new Error(`GIPHY API hatası: ${response.status}`);
        }

        const data = await response.json();

        if (requestId !== gifSearchRequestId) return;

        if (!Array.isArray(data.data)) {
            throw new Error("GIPHY geçerli bir sonuç döndürmedi.");
        }

        const results = data.data.map(gif => ({
            url:
                gif.images?.fixed_height?.url ||
                gif.images?.fixed_width?.url ||
                gif.images?.original?.url ||
                null,
            sourceUrl: gif.url || "",
            title: gif.title || "GIF"
        })).filter(gif => gif.url);

        renderGifResults(results);

        if (gifAttribution) {
            gifAttribution.textContent = "Powered by GIPHY";
        }

    } catch (error) {
        console.error("GIF arama hatası:", error);

        if (requestId === gifSearchRequestId) {
            showGifMessage(
                "GIF'ler yüklenemedi. API anahtarını veya internet bağlantını kontrol et."
            );
        }
    } finally {
        if (requestId === gifSearchRequestId) {
            gifSearchButton.disabled = false;
        }
    }
}

async function sendGif(gif) {
    if (!currentUserId || !currentConversationId) {
        alert("Önce bir sohbete bağlanmalısın.");
        return;
    }

    if (!gif?.url) {
        alert("GIF bağlantısı bulunamadı.");
        return;
    }

    const conversationId = currentConversationId;
    const replyId = selectedReplyMessage?.id || null;

    try {
        const { error } = await supabase
            .from("messages")
            .insert({
                conversation_id: conversationId,
                sender_id: currentUserId,
                body: "GIF gönderdi",
                message_type: "gif",
                gif_url: gif.url,
                gif_source_url: gif.sourceUrl || null,
                reply_to_id: replyId
            });

        if (error) throw error;

        if (selectedReplyMessage?.id === replyId) {
            clearReply();
        }

        if (gifPanel) {
            gifPanel.hidden = true;
        }

        if (currentConversationId === conversationId) {
            await showMessages();
        }

        await loadConversations();

    } catch (error) {
        console.error("GIF gönderme hatası:", error);
        alert("GIF gönderilemedi: " + error.message);
    }
}

gifButton?.addEventListener("click", () => {
    if (!currentConversationId) {
        alert("Önce bir sohbet açmalısın.");
        return;
    }

    if (stickerPanel) {
        stickerPanel.hidden = true;
    }

    gifPanel.hidden = !gifPanel.hidden;

    if (!gifPanel.hidden && gifSearchInput) {
        gifSearchInput.focus();
    }
});

closeGifPanel?.addEventListener("click", () => {
    if (gifPanel) {
        gifPanel.hidden = true;
    }
});

gifSearchButton?.addEventListener("click", searchGifs);

gifSearchInput?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        event.preventDefault();
        searchGifs();
    }
});

// ======================================================
// BİLDİRİM SİSTEMİ
// ======================================================

function updateNotificationButton() {
    if (!enableNotificationsButton) return;

    if (!("Notification" in window)) {
        enableNotificationsButton.textContent =
            "Bildirim desteklenmiyor";
        enableNotificationsButton.disabled = true;
        return;
    }

    if (Notification.permission === "granted") {
        enableNotificationsButton.textContent = "✓ Bildirimler açık";
        enableNotificationsButton.disabled = true;
    } else if (Notification.permission === "denied") {
        enableNotificationsButton.textContent =
            "Bildirim izni engellendi";
        enableNotificationsButton.disabled = true;
    } else {
        enableNotificationsButton.textContent = "🔔 Bildirimleri aç";
        enableNotificationsButton.disabled = false;
    }
}

async function enableNotifications() {
    if (!("Notification" in window)) {
        alert("Tarayıcın masaüstü bildirimlerini desteklemiyor.");
        return;
    }

    if (!currentUserId) {
        alert("Önce hesabına giriş yapmalısın.");
        return;
    }

    if (!window.isSecureContext) {
        alert("Bildirimler için HTTPS veya localhost bağlantısı gerekiyor.");
        return;
    }

    try {
        const permission = await Notification.requestPermission();

        updateNotificationButton();

        if (permission !== "granted") {
            alert(
                "Bildirim izni verilmedi. Tarayıcı ayarlarından izin verebilirsin."
            );
            return;
        }

        startNotificationListener();
        alert("Bildirimler etkinleştirildi.");
    } catch (error) {
        console.error("Bildirim izni hatası:", error);
        alert("Bildirimler etkinleştirilemedi.");
    }
}

async function getNotificationSenderName(newMessage) {
    const conversation = conversations.find(
        item => item.conversation_id === newMessage.conversation_id
    );

    if (conversation?.other_username) {
        return conversation.other_username;
    }

    try {
        const { data, error } = await supabase.rpc(
            "get_chat_usernames",
            {
                p_conversation_id: newMessage.conversation_id
            }
        );

        if (error) throw error;

        const sender = (data || []).find(
            user => user.user_id === newMessage.sender_id
        );

        return sender?.username || "Yeni mesaj";
    } catch (error) {
        console.error("Bildirim göndereni bulunamadı:", error);
        return "Yeni mesaj";
    }
}

async function showMessageNotification(newMessage) {
    if (!newMessage?.conversation_id) return;
    if (newMessage.sender_id === currentUserId) return;

    if (
        !("Notification" in window) ||
        Notification.permission !== "granted"
    ) {
        return;
    }

    const senderName = await getNotificationSenderName(newMessage);

    if (Notification.permission !== "granted") return;

    let notificationBody =
        newMessage.body || "Yeni bir mesaj gönderdi.";

    if (newMessage.message_type === "sticker") {
        notificationBody = "Bir sticker gönderdi.";
    }

    if (newMessage.message_type === "gif") {
        notificationBody = "Bir GIF gönderdi.";
    }

    try {
        const notification = new Notification(senderName, {
            body: notificationBody,
            tag: "raise-chat-" + newMessage.conversation_id
        });

        notification.onclick = async () => {
            window.focus();

            try {
                await loadConversations();

                const targetConversation = conversations.find(
                    item =>
                        item.conversation_id === newMessage.conversation_id
                );

                if (targetConversation) {
                    await openConversation(newMessage.conversation_id);
                }
            } catch (error) {
                console.error("Bildirimden sohbet açma hatası:", error);
            }

            notification.close();
        };
    } catch (error) {
        console.error("Bildirim oluşturma hatası:", error);
    }
}

function startNotificationListener() {
    if (!currentUserId) return;

    if (
        !("Notification" in window) ||
        Notification.permission !== "granted"
    ) {
        return;
    }

    if (notificationChannel) return;

    const channel = supabase
        .channel("raise-chat-notifications-" + currentUserId)
        .on(
            "postgres_changes",
            {
                event: "INSERT",
                schema: "public",
                table: "messages"
            },
            async payload => {
                const newMessage = payload?.new;
                if (!newMessage) return;

              if (
    currentConversationId &&
    newMessage.conversation_id === currentConversationId &&
    newMessage.sender_id !== currentUserId
) {
    await showMessages();
}

                await loadConversations();
                await showMessageNotification(newMessage);
            }
        )
        .subscribe(status => {
            console.log("BİLDİRİM DİNLEYİCİSİ:", status);

            if (
                status === "CHANNEL_ERROR" ||
                status === "TIMED_OUT" ||
                status === "CLOSED"
            ) {
                if (notificationChannel === channel) {
                    notificationChannel = null;
                }
            }
        });

    notificationChannel = channel;
}

enableNotificationsButton?.addEventListener(
    "click",
    enableNotifications
);

updateNotificationButton();

// ======================================================
// UYGULAMAYI BAŞLAT
// ======================================================

async function initializeApp() {
    const urlParams = new URLSearchParams(window.location.search);
    const incomingInviteCode = urlParams.get("invite");

    if (incomingInviteCode && inviteCode) {
        inviteCode.value = incomingInviteCode;
    }

    if (!loginButton) {
        console.error("loginButton HTML içinde bulunamadı.");
        return;
    }

    loginButton.disabled = true;

    try {
        const { data: sessionData, error: sessionError } =
            await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        let session = sessionData.session;

        if (!session) {
            const { data, error } =
                await supabase.auth.signInAnonymously();

            if (error) throw error;

            session = data.session;
        }

        if (!session?.user) {
            throw new Error("Kullanıcı oturumu oluşturulamadı.");
        }

        currentUserId = session.user.id;

        console.log("Supabase bağlantısı başarılı!");
        console.log("Kullanıcı ID:", currentUserId);

        const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("username, invite_code, created_at")
            .eq("id", currentUserId)
            .maybeSingle();

        if (profileError) throw profileError;

        if (profile) {
            username = profile.username;
            currentInviteCode = profile.invite_code || "";
            profileCreatedAt = profile.created_at || null;

            if (currentUsername) {
                currentUsername.textContent = username;
            }

            updateAccountModalInfo();
            updateProfileAvatar(username);

            if (loginScreen) loginScreen.hidden = true;
            if (chatScreen) chatScreen.hidden = false;

            await loadConversations();
        } else {
            if (loginScreen) loginScreen.hidden = false;
            if (chatScreen) chatScreen.hidden = true;
        }

        authReady = true;

        if (
            "Notification" in window &&
            Notification.permission === "granted" &&
            profile
        ) {
            updateNotificationButton();
            startNotificationListener();
        }

    } catch (error) {
        console.error("Uygulama başlatılamadı:", error);
        alert("Uygulama başlatılamadı: " + error.message);
    } finally {
        loginButton.disabled = false;
    }
}

// ======================================================
// PROFİL OLUŞTURMA
// ======================================================

async function login() {
    if (!authReady) return;

    const requestedUsername = usernameInput?.value.trim() || "";

    if (
        requestedUsername.length < 3 ||
        requestedUsername.length > 24
    ) {
        alert("Kullanıcı adı 3-24 karakter arasında olmalı.");
        return;
    }

    loginButton.disabled = true;

    try {
        const { data, error } = await supabase.rpc(
            "create_my_profile",
            { p_username: requestedUsername }
        );

        if (error) throw error;

        const profile = Array.isArray(data) ? data[0] : data;

        if (!profile?.username) {
            throw new Error("Profil bilgisi alınamadı.");
        }

        username = profile.username;

        const { data: profileDetails, error: detailsError } =
            await supabase
                .from("profiles")
                .select("invite_code, created_at")
                .eq("id", currentUserId)
                .single();

        if (detailsError) throw detailsError;

        currentInviteCode =
            profileDetails?.invite_code || profile.invite_code || "";

        profileCreatedAt = profileDetails?.created_at || null;

        if (currentUsername) {
            currentUsername.textContent = username;
        }

        updateAccountModalInfo();
        updateProfileAvatar(username);

        if (loginScreen) loginScreen.hidden = true;
        if (chatScreen) chatScreen.hidden = false;

        await loadConversations();

        if (
            "Notification" in window &&
            Notification.permission === "granted"
        ) {
            updateNotificationButton();
            startNotificationListener();
        }

    } catch (error) {
        console.error("Profil oluşturma hatası:", error);
        alert("Kayıt başarısız: " + error.message);
    } finally {
        loginButton.disabled = false;
    }
}

loginButton?.addEventListener("click", login);

usernameInput?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        login();
    }
});

// ======================================================
// SOHBET LİSTESİ
// ======================================================

async function loadConversations() {
    const { data, error } = await supabase.rpc("get_my_conversations");

    if (error) {
        console.error("Sohbet listesi yüklenemedi:", error);
        alert("Sohbet listesi yüklenemedi: " + error.message);
        return;
    }

    conversations = data || [];

    renderConversationList();

    const stillExists = conversations.some(
        item => item.conversation_id === currentConversationId
    );

    if (conversations.length > 0) {
        if (!stillExists) {
            await openConversation(conversations[0].conversation_id);
        }
    } else {
        currentConversationId = null;

        if (realtimeChannel) {
            const oldChannel = realtimeChannel;
            realtimeChannel = null;
            await supabase.removeChannel(oldChannel);
        }

        showEmptyChat();
    }
}

// ======================================================
// SOHBET LİSTESİNİ ÇİZ
// ======================================================

function renderConversationList() {
    if (!conversationPlaceholder) return;

    conversationPlaceholder.innerHTML = "";

    if (!conversations.length) {
        conversationPlaceholder.innerHTML = `
            <div class="placeholder-icon">✉</div>
            <p>Henüz sohbet yok.</p>
            <span>Davet koduyla yeni bir sohbet başlat.</span>
        `;
        return;
    }

    conversations.forEach(conversation => {
        const item = document.createElement("div");
        item.className = "conversation-item";

        const isActive =
            conversation.conversation_id === currentConversationId;

        Object.assign(item.style, {
            position: "relative",
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: "12px",
            padding: "12px",
            marginBottom: "8px",
            border: isActive
                ? "1px solid #9b6cff"
                : "1px solid #30283e",
            borderRadius: "12px",
            background: isActive
                ? "rgba(155,108,255,0.16)"
                : "rgba(255,255,255,0.025)",
            color: "#eee8ff",
            textAlign: "left",
            cursor: "pointer",
            boxSizing: "border-box"
        });

        const avatar = document.createElement("div");
        const otherUsername = conversation.other_username || "Kullanıcı";

        avatar.textContent = otherUsername.charAt(0).toUpperCase();

        Object.assign(avatar.style, {
            width: "38px",
            height: "38px",
            flexShrink: "0",
            display: "grid",
            placeItems: "center",
            borderRadius: "50%",
            background: "#39265b",
            color: "#c6a8ff",
            fontWeight: "bold"
        });

        const info = document.createElement("div");

        Object.assign(info.style, {
            minWidth: "0",
            flex: "1"
        });

        const name = document.createElement("strong");
        name.textContent = otherUsername;
        name.style.display = "block";
        name.style.fontSize = "14px";

        const preview = document.createElement("span");
        preview.textContent =
            conversation.last_message || "Henüz mesaj yok";

        Object.assign(preview.style, {
            display: "block",
            fontSize: "12px",
            color: "#a79bb8",
            marginTop: "4px",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis"
        });

        info.append(name, preview);

        const menuButton = document.createElement("button");
        menuButton.type = "button";
        menuButton.textContent = "⋮";
        menuButton.title = "Sohbet seçenekleri";
        menuButton.setAttribute("aria-label", "Sohbet seçenekleri");

        Object.assign(menuButton.style, {
            border: "none",
            background: "transparent",
            color: "#c6a8ff",
            fontSize: "22px",
            cursor: "pointer",
            padding: "4px 8px",
            borderRadius: "8px",
            flexShrink: "0"
        });

        const menu = document.createElement("div");
        menu.className = "conversation-options-menu";

        Object.assign(menu.style, {
            display: "none",
            position: "absolute",
            right: "8px",
            top: "42px",
            zIndex: "50",
            padding: "5px",
            background: "#211a2d",
            border: "1px solid #6945a0",
            borderRadius: "9px",
            boxShadow: "0 8px 20px rgba(0,0,0,0.4)"
        });

        const hideButton = document.createElement("button");
        hideButton.type = "button";
        hideButton.textContent = "Sohbeti gizle";

        Object.assign(hideButton.style, {
            border: "none",
            background: "transparent",
            color: "#ffb6c1",
            padding: "9px 12px",
            cursor: "pointer",
            fontSize: "13px",
            whiteSpace: "nowrap"
        });

        menu.addEventListener("click", event => {
            event.stopPropagation();
        });

        hideButton.addEventListener("click", async event => {
            event.stopPropagation();
            menu.style.display = "none";
            await hideConversation(conversation.conversation_id);
        });

        menu.appendChild(hideButton);

        menuButton.addEventListener("click", event => {
            event.stopPropagation();

            const wasOpen = menu.style.display === "block";

            conversationPlaceholder
                .querySelectorAll(".conversation-options-menu")
                .forEach(element => {
                    element.style.display = "none";
                });

            menu.style.display = wasOpen ? "none" : "block";
        });

        item.append(avatar, info, menuButton, menu);

        item.addEventListener("click", () => {
            openConversation(conversation.conversation_id);
        });

        conversationPlaceholder.appendChild(item);
    });
}

// ======================================================
// SOHBET AÇMA VE MOBİL GEÇİŞLER
// ======================================================

function showMobileConversationList() {
    chatScreen?.classList.remove("mobile-chat-open");
}

mobileBackButton?.addEventListener("click", showMobileConversationList);

async function openConversation(conversationId) {
    const selected = conversations.find(
        item => item.conversation_id === conversationId
    );

    if (!selected) return;

    if (currentConversationId !== conversationId) {
        clearReply();
    }

    currentConversationId = conversationId;

    if (stickerPanel) stickerPanel.hidden = true;
    if (gifPanel) gifPanel.hidden = true;

    chatScreen?.classList.add("mobile-chat-open");

    if (chatHeaderTitle) {
        chatHeaderTitle.textContent = selected.other_username || "Sohbet";
    }

    if (chatHeaderSubtitle) {
        chatHeaderSubtitle.textContent = "Özel sohbet";
    }

    renderConversationList();

    await showMessages();

    if (currentConversationId !== conversationId) return;

    await subscribeToMessages(conversationId);
}

// ======================================================
// DAVET KODUYLA BAĞLANTI
// ======================================================

connectButton?.addEventListener("click", async () => {
    const code = inviteCode?.value.trim() || "";

    if (!code) {
        alert("Lütfen davet kodunu gir.");
        return;
    }

    connectButton.disabled = true;
    connectButton.textContent = "Bağlanıyor...";

    try {
        const { data, error } = await supabase.rpc(
            "connect_by_invite",
            { p_invite_code: code }
        );

        if (error) throw error;

        if (!data) {
            throw new Error(
                "Davet kodu geçersiz olabilir veya deneme sınırına ulaşmış olabilirsin. " +
                "Kodunu kontrol et; çok fazla yanlış deneme yaptıysan 15 dakika bekle."
            );
        }

        if (inviteCode) {
            inviteCode.value = "";
        }

        await loadConversations();
        await openConversation(data);

        alert("Başarılı! Sohbet bağlantınız hazır.");
    } catch (error) {
        console.error("Bağlantı hatası:", error);
        alert("Bağlantı kurulamadı: " + error.message);
    } finally {
        connectButton.disabled = false;
        connectButton.innerHTML = "<span>+</span> Bağlan";
    }
});

// ======================================================
// MESAJLARI YÜKLE
// ======================================================

async function showMessages() {
    if (!currentConversationId || !messages) return;

    const selectedConversationId = currentConversationId;

    const { data: users, error: usersError } = await supabase.rpc(
        "get_chat_usernames",
        { p_conversation_id: selectedConversationId }
    );

    if (usersError) {
        console.error("Kullanıcı adları alınamadı:", usersError);
    } else {
        chatUsernames = {};

        (users || []).forEach(user => {
            chatUsernames[user.user_id] = user.username;
        });
    }

    const { data, error } = await supabase
        .from("messages")
        .select(`
            id,
            conversation_id,
            sender_id,
            body,
            created_at,
            message_type,
            sticker_url,
            gif_url,
            gif_source_url,
            reply_to_id
        `)
        .eq("conversation_id", selectedConversationId)
        .order("created_at", { ascending: false })
        .limit(1000);

    if (error) {
        console.error("Mesajlar yüklenemedi:", error);
        return;
    }

    if (currentConversationId !== selectedConversationId) return;

if (!data || data.length === 0) {
    messages.innerHTML =
        '<p class="empty-message">Henüz mesaj yok.</p>';
    return;
}

const renderFragment = document.createDocumentFragment();

const sortedMessages = [...data].reverse();
    // Yanıtlanan mesajları bul.
    const replyIds = [
        ...new Set(
            sortedMessages
                .map(item => item.reply_to_id)
                .filter(Boolean)
        )
    ];

    const messageById = new Map(
        sortedMessages.map(item => [item.id, item])
    );

    if (replyIds.length) {
        const { data: parentMessages, error: parentError } =
            await supabase
                .from("messages")
                .select(`
                    id,
                    conversation_id,
                    sender_id,
                    body,
                    message_type,
                    sticker_url,
                    gif_url,
                    gif_source_url
                `)
                .eq("conversation_id", selectedConversationId)
                .in("id", replyIds);

        if (parentError) {
            console.error(
                "Yanıtlanan mesajlar alınamadı:",
                parentError
            );
        } else {
            (parentMessages || []).forEach(parent => {
                messageById.set(parent.id, parent);
            });
        }
    }

    if (currentConversationId !== selectedConversationId) return;

    // Özel sticker görsellerinin bağlantıları.
    const stickerPaths = [
        ...new Set(
            sortedMessages
                .filter(
                    item =>
                        item.message_type === "sticker" &&
                        item.sticker_url
                )
                .map(item => item.sticker_url)
        )
    ];

    const stickerUrlMap = {};

    await Promise.all(
        stickerPaths.map(async path => {
            try {
                const { data: signedData, error: signedError } =
                    await supabase
                        .storage
                        .from("stickers")
                        .createSignedUrl(path, 3600);

                if (signedError) throw signedError;

                stickerUrlMap[path] = signedData?.signedUrl || null;
            } catch (error) {
                console.error(
                    "Sticker görüntüleme bağlantısı alınamadı:",
                    error
                );

                stickerUrlMap[path] = null;
            }
        })
    );

    if (currentConversationId !== selectedConversationId) return;

    const today = new Date();
    const yesterday = new Date();

    yesterday.setDate(today.getDate() - 1);

    function getDateKey(date) {
        return date.getFullYear() + "-" +
            String(date.getMonth() + 1).padStart(2, "0") + "-" +
            String(date.getDate()).padStart(2, "0");
    }

    function getDateLabel(date) {
        if (getDateKey(date) === getDateKey(today)) {
            return "Bugün";
        }

        if (getDateKey(date) === getDateKey(yesterday)) {
            return "Dün";
        }

        return date.toLocaleDateString("tr-TR", {
            day: "numeric",
            month: "long"
        });
    }

    let previousDateKey = null;

    sortedMessages.forEach(item => {
        const messageDate = new Date(item.created_at);
        const currentDateKey = getDateKey(messageDate);

        if (currentDateKey !== previousDateKey) {
            const dateDivider = document.createElement("div");
            dateDivider.textContent = getDateLabel(messageDate);

            Object.assign(dateDivider.style, {
                textAlign: "center",
                color: "#c4b5d5",
                fontSize: "12px",
                margin: "18px auto",
                padding: "6px 12px",
                background: "#30283e",
                borderRadius: "12px",
                width: "fit-content"
            });

          renderFragment.appendChild(dateDivider);
            previousDateKey = currentDateKey;
        }

        const message = document.createElement("div");
        const isMine = item.sender_id === currentUserId;

        message.dataset.messageId = item.id;
        message.dataset.conversationId = item.conversation_id;

        const senderName =
            chatUsernames[item.sender_id] || "Bilinmeyen kullanıcı";

        const timeText = document.createElement("div");

        timeText.textContent = messageDate.toLocaleTimeString("tr-TR", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Europe/Istanbul"
        });

        Object.assign(timeText.style, {
            fontSize: "11px",
            color: "#d8c9e8",
            textAlign: "right",
            marginTop: "5px"
        });

        // YANIT ALINTI KARTI
        if (item.reply_to_id) {
            const parentMessage = messageById.get(item.reply_to_id);

            if (
                parentMessage &&
                (
                    !parentMessage.conversation_id ||
                    parentMessage.conversation_id === selectedConversationId
                )
            ) {
                message.appendChild(createReplyCard(parentMessage));
            }
        }

        // GIF MESAJI
        if (item.message_type === "gif") {
            const senderLabel = document.createElement("div");
            senderLabel.textContent = senderName;

            Object.assign(senderLabel.style, {
                fontSize: "11px",
                color: "#e2d5f3",
                marginBottom: "5px"
            });

            message.appendChild(senderLabel);

            if (item.gif_url) {
                const gifImage = document.createElement("img");

                gifImage.src = item.gif_url;
                gifImage.alt = "Gönderilen GIF";
                gifImage.loading = "lazy";

                Object.assign(gifImage.style, {
                    display: "block",
                    maxWidth: "220px",
                    maxHeight: "220px",
                    width: "auto",
                    height: "auto",
                    objectFit: "contain",
                    borderRadius: "9px"
                });

                gifImage.onerror = () => {
                    gifImage.alt = "GIF yüklenemedi";
                    gifImage.style.display = "none";

                    const errorText = document.createElement("div");
                    errorText.textContent = "GIF görüntülenemedi.";

                    Object.assign(errorText.style, {
                        fontSize: "12px",
                        color: "#e8cfff"
                    });

                    message.insertBefore(errorText, timeText);
                };

                message.appendChild(gifImage);

                if (item.gif_source_url) {
                    const sourceLink = document.createElement("a");

                    sourceLink.href = item.gif_source_url;
                    sourceLink.target = "_blank";
                    sourceLink.rel = "noopener noreferrer";
                    sourceLink.textContent = "Kaynağı görüntüle";

                    Object.assign(sourceLink.style, {
                        display: "block",
                        fontSize: "10px",
                        color: "#d8c9e8",
                        marginTop: "5px",
                        textDecoration: "underline"
                    });

                    message.appendChild(sourceLink);
                }
            } else {
                const errorText = document.createElement("div");
                errorText.textContent = "GIF bağlantısı bulunamadı.";
                message.appendChild(errorText);
            }

        // STICKER MESAJI
        } else if (item.message_type === "sticker") {
            const senderLabel = document.createElement("div");
            senderLabel.textContent = senderName;

            Object.assign(senderLabel.style, {
                fontSize: "11px",
                color: "#e2d5f3",
                marginBottom: "5px"
            });

            message.appendChild(senderLabel);

            if (item.sticker_url) {
                const imageUrl = stickerUrlMap[item.sticker_url];

                if (imageUrl) {
                    const stickerImage = document.createElement("img");

                    stickerImage.src = imageUrl;
                    stickerImage.alt = "Sticker";
                    stickerImage.loading = "lazy";
                    stickerImage.className = "message-sticker";

                    stickerImage.onerror = () => {
                        stickerImage.alt = "Sticker yüklenemedi";
                    };

                    message.appendChild(stickerImage);
                } else {
                    const errorText = document.createElement("div");
                    errorText.textContent = "Sticker görüntülenemedi.";

                    Object.assign(errorText.style, {
                        fontSize: "12px",
                        color: "#e8cfff"
                    });

                    message.appendChild(errorText);
                }
            } else if (item.gif_url) {
                const stickerImage = document.createElement("img");

                stickerImage.src = item.gif_url;
                stickerImage.alt = "Gönderilen sticker";
                stickerImage.loading = "lazy";
                stickerImage.className = "message-sticker";

                Object.assign(stickerImage.style, {
                    display: "block",
                    maxWidth: "180px",
                    maxHeight: "180px",
                    width: "auto",
                    height: "auto",
                    objectFit: "contain",
                    borderRadius: "9px"
                });

                stickerImage.onerror = () => {
                    stickerImage.alt = "Sticker yüklenemedi";
                    stickerImage.style.display = "none";
                };

                message.appendChild(stickerImage);
            } else {
                const emojiSticker = document.createElement("div");
                emojiSticker.textContent = item.body || "✨";

                Object.assign(emojiSticker.style, {
                    fontSize: "48px",
                    lineHeight: "1.3",
                    textAlign: "center",
                    padding: "4px"
                });

                message.appendChild(emojiSticker);
            }

        // NORMAL METİN MESAJI
        } else {
            const messageText = document.createElement("div");
            messageText.textContent = senderName + ": " + item.body;
            message.appendChild(messageText);
        }

        message.appendChild(timeText);

        Object.assign(message.style, {
            background: isMine ? "#713fc4" : "#30283e",
            color: "#ffffff",
            padding: "10px 14px",
            borderRadius: "10px",
            marginBottom: "10px",
            marginLeft: isMine ? "auto" : "0",
            maxWidth: "75%",
            width: "fit-content",
            overflowWrap: "anywhere",
            touchAction: "pan-y"
        });

        attachReplyGestures(message, item);

       renderFragment.appendChild(message);
    });

  if (currentConversationId !== selectedConversationId) return;

messages.replaceChildren(renderFragment);
messages.scrollTop = messages.scrollHeight;
}

// ======================================================
// REALTIME MESAJ DİNLEYİCİSİ
// ======================================================

async function subscribeToMessages(conversationId) {
    if (!conversationId) return;

    if (realtimeChannel) {
        const oldChannel = realtimeChannel;
        realtimeChannel = null;
        await supabase.removeChannel(oldChannel);
    }

    if (currentConversationId !== conversationId) return;

    const channel = supabase
        .channel(
            "raise-chat-conversation-" +
            conversationId + "-" + currentUserId
        )
        .on(
            "postgres_changes",
            {
                event: "INSERT",
                schema: "public",
                table: "messages"
            },
            async payload => {
                const newMessage = payload?.new;

                if (!newMessage) return;
                if (newMessage.conversation_id !== conversationId) return;

if (currentConversationId === conversationId) {
    if (newMessage.sender_id !== currentUserId) {
        await showMessages();
    }
}

await loadConversations();
            }
        )
        .subscribe(status => {
            console.log("SOHBET REALTIME DURUMU:", status);

            if (
                status === "CHANNEL_ERROR" ||
                status === "TIMED_OUT" ||
                status === "CLOSED"
            ) {
                console.error(
                    "Sohbet Realtime bağlantısı kurulamadı/kesildi."
                );
            }
        });

    realtimeChannel = channel;
}

// ======================================================
// MESAJ GÖNDERME
// ======================================================

async function sendMessage() {
    const messageText = messageInput?.value.trim() || "";

    if (!currentUserId) {
        alert("Önce hesabına giriş yapmalısın.");
        return;
    }

    if (!currentConversationId) {
        alert("Önce bir sohbete bağlanmalısın.");
        return;
    }

    if (!messageText) return;

    if (sendButton) {
        sendButton.disabled = true;
    }

    try {
        const conversationId = currentConversationId;
        const replyId = selectedReplyMessage?.id || null;

        const { error } = await supabase
            .from("messages")
            .insert({
                conversation_id: conversationId,
                sender_id: currentUserId,
                body: messageText,
                reply_to_id: replyId
            });

        if (error) throw error;

        if (messageInput) {
            messageInput.value = "";
        }

        if (selectedReplyMessage?.id === replyId) {
            clearReply();
        }

        if (currentConversationId === conversationId) {
            await showMessages();
        }

        await loadConversations();

    } catch (error) {
        console.error("Mesaj gönderme hatası:", error);
        alert("Mesaj gönderilemedi: " + error.message);
    } finally {
        if (sendButton) {
            sendButton.disabled = false;
        }
    }
}

sendButton?.addEventListener("click", sendMessage);

messageInput?.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
});

// ======================================================
// SEKMEYE GERİ DÖNÜNCE AÇIK SOHBETİ YENİLE
// ======================================================

async function refreshOpenConversation() {
    if (!currentUserId || !currentConversationId) return;

    const now = Date.now();

    if (now - lastConversationRefresh < 800) return;

    lastConversationRefresh = now;

    try {
        await showMessages();
        await loadConversations();
    } catch (error) {
        console.error("Sohbet yenileme hatası:", error);
    }
}

window.addEventListener("focus", refreshOpenConversation);

document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
        refreshOpenConversation();
    }
});

// ======================================================
// SOHBET GİZLEME
// ======================================================

async function hideConversation(conversationId) {
    const confirmed = confirm(
        "Bu sohbet yalnızca senin listenden kaldırılacak. " +
        "Mesajlar silinmeyecek ve diğer kişinin listesinden kaldırılmayacak. Devam edilsin mi?"
    );

    if (!confirmed) return;

    try {
        const { error } = await supabase.rpc("hide_conversation", {
            p_conversation_id: conversationId
        });

        if (error) throw error;

        if (currentConversationId === conversationId) {
            currentConversationId = null;
            clearReply();

            if (realtimeChannel) {
                const oldChannel = realtimeChannel;
                realtimeChannel = null;
                await supabase.removeChannel(oldChannel);
            }
        }

        await loadConversations();

        alert("Sohbet kendi listenden kaldırıldı. Mesajlar silinmedi.");

    } catch (error) {
        console.error("Sohbet gizleme hatası:", error);
        alert("Sohbet gizlenemedi: " + error.message);
    }
}

// ======================================================
// BAŞLAT
// ======================================================

initializeApp();
