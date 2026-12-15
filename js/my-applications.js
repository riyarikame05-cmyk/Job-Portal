const API_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname) ? "http://localhost:3000" : "";
const token = localStorage.getItem("token");
const container = document.getElementById("applicationsContainer");

const stages = ["Applied", "Shortlisted", "Interview", "Selected"];

function showMessage(message) {
    container.replaceChildren();

    const paragraph = document.createElement("p");
    paragraph.className = "page-message";
    paragraph.setAttribute("role", "status");
    paragraph.textContent = message;

    container.appendChild(paragraph);
}

function addDetail(card, label, value) {
    const paragraph = document.createElement("p");
    const strong = document.createElement("strong");

    strong.textContent = `${label}: `;
    paragraph.append(
        strong,
        document.createTextNode(String(value || "Not specified"))
    );

    card.appendChild(paragraph);
}

function addStatus(card, currentStatus) {
    const status = currentStatus || "Unknown";

    const badge = document.createElement("p");
    badge.className = status === "Rejected"
        ? "status status-rejected"
        : "status";
    badge.textContent = `Current status: ${status}`;
    card.appendChild(badge);

    const heading = document.createElement("h3");
    heading.className = "progress-heading";
    heading.textContent = "Application stages";
    card.appendChild(heading);

    if (status === "Rejected") {
        const decision = document.createElement("p");
        decision.className = "decision-message";
        decision.textContent = "This application was not selected.";
        card.appendChild(decision);
        return;
    }

    if (!stages.includes(status)) {
        const message = document.createElement("p");
        message.textContent = "The current stage is unavailable.";
        card.appendChild(message);
        return;
    }

    const list = document.createElement("ol");
    list.className = "stage-list";
    list.setAttribute("aria-label", "Application stages");

    stages.forEach(stage => {
        const item = document.createElement("li");
        item.className = "stage";

        if (stage === status) {
            item.classList.add("stage-current");
            item.setAttribute("aria-current", "step");
        }

        const marker = document.createElement("span");
        marker.className = "stage-marker";
        marker.setAttribute("aria-hidden", "true");

        const label = document.createElement("span");
        label.textContent = stage === status ? `${stage} (current)` : stage;

        item.append(marker, label);
        list.appendChild(item);
    });

    card.appendChild(list);

    const note = document.createElement("p");
    note.className = "stage-note";
    note.textContent =
        "Only your current status is shown; stages may be skipped.";
    card.appendChild(note);
}

async function loadApplications() {
    showMessage("Loading your applications...");

    try {
        const response = await fetch(
            `${API_URL}/api/jobs/my/applications`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error("The server returned an invalid response.");
        }

        if (!response.ok) {
            throw new Error(
                data.message || `Request failed (${response.status}).`
            );
        }

        if (!Array.isArray(data.jobs)) {
            throw new Error("The application list was not returned.");
        }

        container.replaceChildren();

        if (data.jobs.length === 0) {
            showMessage("You haven't applied to any jobs yet.");
            return;
        }

        data.jobs.forEach(job => {
            const card = document.createElement("article");
            card.className = "card";

            const title = document.createElement("h2");
            title.textContent = job.title || "Untitled job";
            card.appendChild(title);

            addDetail(card, "Company", job.company);
            addDetail(card, "Location", job.location);
            addDetail(card, "Salary", job.salary);

            if (job.appliedAt) {
                const date = new Date(job.appliedAt);

                if (!Number.isNaN(date.getTime())) {
                    addDetail(card, "Applied on", date.toLocaleDateString());
                }
            }

            addStatus(card, job.applicationStatus);
            container.appendChild(card);
        });
    } catch (error) {
        console.error("Unable to load applications:", error);
        showMessage(`Unable to load applications: ${error.message}`);
    }
}

if (!token) {
    window.location.replace("login.html");
} else {
    loadApplications();
}