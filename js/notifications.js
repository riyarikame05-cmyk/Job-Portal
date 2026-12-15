(() => {
    const API_URL = (
    ["localhost", "127.0.0.1"].includes(window.location.hostname)
        ? "http://localhost:3000"
        : ""
) + "/api/notifications";

    const toggle = document.getElementById("notificationToggle");
    const panel = document.getElementById("notificationPanel");
    const badge = document.getElementById("notificationBadge");
    const message = document.getElementById("notificationMessage");
    const list = document.getElementById("notificationList");

    const token = localStorage.getItem("token");

    if (!toggle || !panel || !badge || !message || !list || !token) {
        return;
    }

    async function loadNotifications() {
        try {
            const response = await fetch(API_URL, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (!response.ok) {
                throw new Error("Unable to load notifications.");
            }

            const data = await response.json();

            const notifications = Array.isArray(data.notifications)
                ? data.notifications
                : [];

            const count = Number(data.unreadCount) || 0;

            badge.textContent = String(count);

            badge.setAttribute(
                "aria-label",
                `${count} unread notification${count === 1 ? "" : "s"}`
            );

            list.replaceChildren();

            if (notifications.length === 0) {
                message.textContent = "You have no notifications yet.";
                return;
            }

            message.textContent = "Showing your latest notifications.";

            notifications.forEach(notification => {
                const item = document.createElement("li");
                item.className = "notification-item";

                const text = document.createElement("p");
                text.textContent = notification.message;

                if (!notification.isRead) {
                    const label = document.createElement("strong");
                    label.textContent = "New: ";
                    text.prepend(label);
                }

                const date = document.createElement("time");
                const createdAt = new Date(notification.createdAt);

                if (!Number.isNaN(createdAt.getTime())) {
                    date.dateTime = createdAt.toISOString();
                    date.textContent = createdAt.toLocaleString();
                }

                item.append(text, date);

                if (!notification.isRead) {
                    const button = document.createElement("button");

                    button.type = "button";
                    button.textContent = "Mark as read";

                    button.addEventListener("click", async () => {
                        button.disabled = true;

                        try {
                            const response = await fetch(
                                `${API_URL}/${encodeURIComponent(notification._id)}/read`,
                                {
                                    method: "PATCH",
                                    headers: {
                                        Authorization: `Bearer ${token}`
                                    }
                                }
                            );

                            if (!response.ok) {
                                throw new Error(
                                    "Unable to update notification."
                                );
                            }

                            await loadNotifications();
                        } catch (error) {
                            console.error(
                                "Mark notification as read error:",
                                error
                            );

                            message.textContent = error.message;
                            button.disabled = false;
                        }
                    });

                    item.appendChild(button);
                }

                list.appendChild(item);
            });
        } catch (error) {
            console.error("Load notifications error:", error);
            message.textContent = "Unable to load notifications. Try again.";
        }
    }

    toggle.addEventListener("click", () => {
        const opening = panel.hidden;

        panel.hidden = !opening;
        toggle.setAttribute("aria-expanded", String(opening));

        if (opening) {
            loadNotifications();
        }
    });

    // Load the unread count when the dashboard opens.
    loadNotifications();
})();