
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://mlljhxdqpibzkxldhmez.supabase.co";
const SUPABASE_KEY = "sb_publishable_WTaC55ECAvP2Jq47qDqWWg_vmQf-w7k";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
    }
});

// HTML elemanları
const loginScreen = document.getElementById("loginScreen");
const chatScreen = document.getElementById("chatScreen");
const mobileBackButton = document.getElementById("mobileBackButton");
console.log("Mobil geri butonu:", mobileBackButton);

const usernameInput = document.getElementById("usernameInput");
const loginButton = document.getElementById("loginButton");
const currentUsername = document.getElementById("currentUsername");

const inviteCode = document.getElementById("inviteCode");
const connectButton = document.getElementById("connectButton");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");

const enableNotificationsButton =
    document.getElementById("enableNotificationsButton");

const messages = document.getElementById("messages");

const conversationPlaceholder =
    document.querySelector(".conversation-placeholder");

const chatHeaderTitle =
    document.querySelector(".chat-contact h2");

const chatHeaderSubtitle =
    document.querySelector(".chat-contact p");

// Uygulama değişkenleri
let currentUserId = null;
let currentConversationId = null;
let realtimeChannel = null;
let notificationChannel = null;

let username = "";
let chatUsernames = {};
let conversations = [];
let authReady = false;
let currentInviteCode = "";
let profileCreatedAt = null;

// Hesap yönetimi HTML elemanları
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

// Hesap penceresini body içerisine taşı
if (accountModal) {
    document.body.appendChild(accountModal);
    accountModal.style.zIndex = "99999";
    accountModal.style.position = "fixed";
    accountModal.style.inset = "0";
}

// Profil avatarını güncelle
function updateProfileAvatar(name) {
    const avatar = document.getElementById("profileAvatar");

    if (avatar) {
        avatar.textContent = name
            ? name.charAt(0).toUpperCase()
            : "?";
    }
}

// Sohbet ekranının boş durumunu göster
function showEmptyChat() {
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
}

// Davet bağlantısı oluştur
function generateInviteLink() {
    if (!currentInviteCode) return "";

    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("invite", currentInviteCode);

    return url.toString();
}

// Hesap penceresindeki bilgileri güncelle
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

// Hesap penceresini aç
function openAccountModal() {
    if (!currentUserId || !accountModal) return;

    updateAccountModalInfo();

    accountModal.hidden = false;
    accountModal.style.display = "flex";

    document.body.classList.add("modal-open");

    console.log("Hesap penceresi açıldı.");
}

// Hesap penceresini kapat
function closeAccountWindow() {
    if (accountModal) {
        accountModal.hidden = true;
        accountModal.style.display = "none";
    }

    document.body.classList.remove("modal-open");
}

// Bilgiyi panoya kopyala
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

// Kullanıcı adını değiştir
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

// Hesap yönetimi olayları
if (profileButton) {
    profileButton.addEventListener("click", openAccountModal);
}

if (closeAccountModal) {
    closeAccountModal.addEventListener("click", closeAccountWindow);
}

if (accountModal) {
    accountModal.addEventListener("click", (event) => {
        if (event.target === accountModal) {
            closeAccountWindow();
        }
    });
}

document.addEventListener("keydown", (event) => {
    if (
        event.key === "Escape" &&
        accountModal &&
        !accountModal.hidden
    ) {
        closeAccountWindow();
    }
});

if (copyAccountIdButton) {
    copyAccountIdButton.addEventListener("click", () => {
        copyAccountValue(currentUserId, "Hesap kimliği");
    });
}

if (copyInviteCodeButton) {
    copyInviteCodeButton.addEventListener("click", () => {
        copyAccountValue(currentInviteCode, "Davet kodu");
    });
}

if (copyInviteLinkButton) {
    copyInviteLinkButton.addEventListener("click", () => {
        const link = generateInviteLink();

        if (!link) {
            alert("Davet bağlantısı oluşturulamadı.");
            return;
        }

        copyAccountValue(link, "Davet bağlantısı");
    });
}

if (saveUsernameButton) {
    saveUsernameButton.addEventListener("click", saveUsername);
}

if (newUsernameInput) {
    newUsernameInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") saveUsername();
    });
}

// BİLDİRİM SİSTEMİ

// Bildirim butonunun durumunu ayarla
function updateNotificationButton() {
    if (!enableNotificationsButton) return;

    if (!("Notification" in window)) {
        enableNotificationsButton.textContent = "Bildirim desteklenmiyor";
        enableNotificationsButton.disabled = true;
        return;
    }

    if (Notification.permission === "granted") {
        enableNotificationsButton.textContent = "✓ Bildirimler açık";
        enableNotificationsButton.disabled = true;
    } else if (Notification.permission === "denied") {
        enableNotificationsButton.textContent = "Bildirim izni engellendi";
        enableNotificationsButton.disabled = true;
    } else {
        enableNotificationsButton.textContent = "🔔 Bildirimleri aç";
        enableNotificationsButton.disabled = false;
    }
}

// Bildirim izni iste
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

        if (permission !== "granted") {
            updateNotificationButton();
            alert("Bildirim izni verilmedi. Tarayıcı ayarlarından izin verebilirsin.");
            return;
        }

        updateNotificationButton();
        startNotificationListener();

        alert("Bildirimler etkinleştirildi.");
    } catch (error) {
        console.error("Bildirim izni hatası:", error);
        alert("Bildirimler etkinleştirilemedi.");
    }
}

// Tüm sohbetlerden gelen mesajları dinle
function startNotificationListener() {
    if (!currentUserId || notificationChannel) return;

    if (
        !("Notification" in window) ||
        Notification.permission !== "granted"
    ) {
        return;
    }

    notificationChannel = supabase
        .channel("raise-chat-notifications-" + currentUserId)
        .on(
            "postgres_changes",
            {
                event: "INSERT",
                schema: "public",
                table: "messages"
            },
            async (payload) => {
                const newMessage = payload.new;

                if (!newMessage) return;

                // Kendi mesajlarımız için bildirim gösterme
                if (newMessage.sender_id === currentUserId) return;

                // Açık olan sohbet için bildirim gösterme
                if (
                    currentConversationId ===
                    newMessage.conversation_id
                ) {
                    return;
                }

                if (Notification.permission !== "granted") return;

                // Gönderenin adını sohbet listesinden bul
                let conversation = conversations.find(
                    (item) =>
                        item.conversation_id ===
                        newMessage.conversation_id
                );

                // Sohbet listesinde bulunmuyorsa listeyi yenile
                if (!conversation) {
                    await loadConversations();

                    conversation = conversations.find(
                        (item) =>
                            item.conversation_id ===
                            newMessage.conversation_id
                    );
                }

                const senderName =
                    conversation?.other_username || "Yeni mesaj";

                const notification = new Notification(senderName, {
                    body: newMessage.body || "Yeni bir mesaj gönderdi.",
                    tag: "raise-chat-" + newMessage.conversation_id
                });

                // Bildirime tıklanınca ilgili sohbeti aç
                notification.onclick = async () => {
                    window.focus();

                    try {
                        await loadConversations();

                        const targetConversation = conversations.find(
                            (item) =>
                                item.conversation_id ===
                                newMessage.conversation_id
                        );

                        if (targetConversation) {
                            await openConversation(
                                newMessage.conversation_id
                            );
                        }
                    } catch (error) {
                        console.error(
                            "Bildirimden sohbet açma hatası:",
                            error
                        );
                    }

                    notification.close();
                };
            }
        )
        .subscribe((status) => {
            console.log("BİLDİRİM DİNLEYİCİSİ:", status);
        });
}

// Bildirim butonu olayı
if (enableNotificationsButton) {
    enableNotificationsButton.addEventListener(
        "click",
        enableNotifications
    );
}

updateNotificationButton();

// Uygulamayı başlat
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

            console.log("Mevcut profil:", username);
            console.log("Davet kodun:", profile.invite_code);

            await loadConversations();
        } else {
            if (loginScreen) loginScreen.hidden = false;
            if (chatScreen) chatScreen.hidden = true;
        }

        authReady = true;

        // Daha önce bildirim izni verilmişse dinleyiciyi başlat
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

// Profil oluşturma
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

        const { data: profileDetails, error: detailsError } = await supabase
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

        console.log("Profil oluşturuldu:", username);
        console.log("Davet kodun:", profile.invite_code);

        await loadConversations();

        // İzin daha önce verilmişse bildirimleri başlat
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

if (loginButton) {
    loginButton.addEventListener("click", login);
}

if (usernameInput) {
    usernameInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") login();
    });
}

// Sohbet listesini getir
async function loadConversations() {
    const { data, error } = await supabase.rpc("get_my_conversations");

    if (error) {
        console.error("Sohbet listesi yüklenemedi:", error);
        alert("Sohbet listesi yüklenemedi: " + error.message);
        return;
    }

    conversations = data || [];

    console.log("SOHBET LİSTESİ:", conversations);
    console.log("OTURUM KULLANICISI:", currentUserId);

    renderConversationList();

    const stillExists = conversations.some(
        (item) => item.conversation_id === currentConversationId
    );

    if (conversations.length > 0) {
        if (!stillExists) {
            await openConversation(conversations[0].conversation_id);
        }
    } else {
        currentConversationId = null;

        if (realtimeChannel) {
            await supabase.removeChannel(realtimeChannel);
            realtimeChannel = null;
        }

        showEmptyChat();
    }
}

// Sol sohbet listesini çiz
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

    conversations.forEach((conversation) => {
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

        // Üç nokta menü düğmesi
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

        // Açılır seçenek menüsü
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

        menu.addEventListener("click", (event) => {
            event.stopPropagation();
        });

        hideButton.addEventListener("click", async (event) => {
            event.stopPropagation();
            menu.style.display = "none";
            await hideConversation(conversation.conversation_id);
        });

        menu.appendChild(hideButton);

        menuButton.addEventListener("click", (event) => {
            event.stopPropagation();

            const wasOpen = menu.style.display === "block";

            conversationPlaceholder
                .querySelectorAll(".conversation-options-menu")
                .forEach((element) => {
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

// Seçilen sohbeti aç
function showMobileConversationList() {
    if (chatScreen) {
        chatScreen.classList.remove("mobile-chat-open");
    }
}

if (mobileBackButton) {
    mobileBackButton.addEventListener("click", showMobileConversationList);
}

async function openConversation(conversationId) {
    const selected = conversations.find(
        (item) => item.conversation_id === conversationId
    );

    if (!selected) return;

    currentConversationId = conversationId;

    if (chatScreen) {
        chatScreen.classList.add("mobile-chat-open");
    }

    if (chatHeaderTitle) {
        chatHeaderTitle.textContent = selected.other_username || "Sohbet";
    }

    if (chatHeaderSubtitle) {
        chatHeaderSubtitle.textContent = "Özel sohbet";
    }

    renderConversationList();

    await showMessages();
    subscribeToMessages();
}

// Davet koduyla bağlantı
if (connectButton) {
    connectButton.addEventListener("click", async () => {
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
                throw new Error("Sohbet bağlantısı için yanıt alınamadı.");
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
}

// Mesajları yükle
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

        (users || []).forEach((user) => {
            chatUsernames[user.user_id] = user.username;
        });
    }

    const { data, error } = await supabase
        .from("messages")
        .select("id, sender_id, body, created_at")
        .eq("conversation_id", selectedConversationId)
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Mesajlar yüklenemedi:", error);
        return;
    }

    if (currentConversationId !== selectedConversationId) return;

    messages.innerHTML = "";

    if (!data || data.length === 0) {
        messages.innerHTML =
            '<p class="empty-message">Henüz mesaj yok.</p>';
        return;
    }

    data.forEach((item) => {
        const message = document.createElement("div");
        const isMine = item.sender_id === currentUserId;

        const senderName =
            chatUsernames[item.sender_id] || "Bilinmeyen kullanıcı";

        message.textContent = senderName + ": " + item.body;

        Object.assign(message.style, {
            background: isMine ? "#713fc4" : "#30283e",
            color: "#ffffff",
            padding: "10px 14px",
            borderRadius: "10px",
            marginBottom: "10px",
            marginLeft: isMine ? "auto" : "0",
            maxWidth: "75%",
            width: "fit-content",
            overflowWrap: "anywhere"
        });

        messages.appendChild(message);
    });

    messages.scrollTop = messages.scrollHeight;
}

// Realtime mesaj dinleyicisi
function subscribeToMessages() {
    if (!currentConversationId) return;

    if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
        realtimeChannel = null;
    }

    const subscribedConversationId = currentConversationId;

    realtimeChannel = supabase
        .channel("oriens-chat-" + subscribedConversationId)
        .on(
            "postgres_changes",
            {
                event: "INSERT",
                schema: "public",
                table: "messages",
                filter: "conversation_id=eq." + subscribedConversationId
            },
            async () => {
                if (currentConversationId === subscribedConversationId) {
                    await showMessages();
                }

                await loadConversations();
            }
        )
        .subscribe((status) => {
            console.log("REALTIME DURUMU:", status);
        });
}

// Mesaj gönderme
async function sendMessage() {
    const messageText = messageInput?.value.trim() || "";

    if (!currentConversationId) {
        alert("Önce bir sohbete bağlanmalısın.");
        return;
    }

    if (!messageText) return;

    sendButton.disabled = true;

    try {
        const { error } = await supabase
            .from("messages")
            .insert({
                conversation_id: currentConversationId,
                sender_id: currentUserId,
                body: messageText
            });

        if (error) throw error;

        messageInput.value = "";

        await showMessages();
        await loadConversations();
    } catch (error) {
        console.error("Mesaj gönderme hatası:", error);
        alert("Mesaj gönderilemedi: " + error.message);
    } finally {
        sendButton.disabled = false;
    }
}

if (sendButton) {
    sendButton.addEventListener("click", sendMessage);
}

if (messageInput) {
    messageInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
        }
    });
}

// Sohbeti yalnızca mevcut kullanıcının listesinden gizle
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

            if (realtimeChannel) {
                await supabase.removeChannel(realtimeChannel);
                realtimeChannel = null;
            }
        }

        await loadConversations();

        alert("Sohbet kendi listenden kaldırıldı. Mesajlar silinmedi.");
    } catch (error) {
        console.error("Sohbet gizleme hatası:", error);
        alert("Sohbet gizlenemedi: " + error.message);
    }
}

// Başlat
initializeApp();
