const API_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname) ? "http://localhost:3000" : "";
const token = localStorage.getItem("token");

const params = new URLSearchParams(window.location.search);
const jobId = params.get("jobId");

const container = document.getElementById("applicantsContainer");

const statuses = [
    "Applied",
    "Shortlisted",
    "Interview",
    "Selected",
    "Rejected"
];

function showMessage(message) {
    container.replaceChildren();

    const paragraph = document.createElement("p");
    paragraph.setAttribute("role", "status");
    paragraph.textContent = message;
    container.appendChild(paragraph);
}

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            ...options.headers,
            Authorization: `Bearer ${token}`
        }
    });

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error(`Invalid server response (${response.status}).`);
    }

    if (!response.ok) {
        throw new Error(data.message || `Request failed (${response.status}).`);
    }

    return data;
}

function addDetail(card, label, value) {
    const paragraph = document.createElement("p");
    const bold = document.createElement("strong");

    bold.textContent = `${label}: `;
    paragraph.append(
        bold,
        document.createTextNode(String(value || "Not provided"))
    );

    card.appendChild(paragraph);
}

async function downloadResume(userId, button) {
    button.disabled = true;
    button.textContent = "Downloading...";

    try {
        const response = await fetch(
            `${API_URL}/api/jobs/${encodeURIComponent(jobId)}` +
            `/applicants/${encodeURIComponent(userId)}/resume`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            let data = {};

            try {
                data = await response.json();
            } catch {
                // The error response may not contain JSON.
            }

            throw new Error(data.message || "Unable to download resume.");
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "resume.pdf";
        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
        console.error("Resume download error:", error);
        alert(error.message || "Unable to download resume.");
    } finally {
        button.disabled = false;
        button.textContent = "Download Resume";
    }
}

async function updateStatus(userId, status) {
    return apiRequest(
        `${API_URL}/api/jobs/${encodeURIComponent(jobId)}` +
        `/applicants/${encodeURIComponent(userId)}`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ status })
        }
    );
}

function createApplicantCard(applicant) {
    const card = document.createElement("article");
    card.className = "card";

    const user = applicant.userId;
    const userId = user?._id;

    const heading = document.createElement("h3");
    heading.textContent = user?.name || "Unknown applicant";
    card.appendChild(heading);

    const skills = Array.isArray(user?.skills)
        ? user.skills.filter(skill => typeof skill === "string").join(", ")
        : "";

    addDetail(card, "Email", user?.email);
    addDetail(card, "Phone", user?.phone);
    addDetail(card, "Skills", skills);
    addDetail(card, "Cover letter", applicant.coverLetter);
    addDetail(card, "Current status", applicant.status);

    if (!userId) {
        addDetail(card, "Account", "User is no longer available");
        return card;
    }

    if (applicant.resume) {
        const downloadButton = document.createElement("button");
        downloadButton.type = "button";
        downloadButton.className = "download-btn";
        downloadButton.textContent = "Download Resume";

        downloadButton.addEventListener("click", () => {
            downloadResume(userId, downloadButton);
        });

        card.appendChild(downloadButton);
    }

    const label = document.createElement("label");
    label.textContent = "Update status: ";

    const select = document.createElement("select");

    statuses.forEach(status => {
        const option = document.createElement("option");
        option.value = status;
        option.textContent = status;
        option.selected = applicant.status === status;
        select.appendChild(option);
    });

    select.addEventListener("change", async () => {
        const previousStatus = applicant.status;
        select.disabled = true;

        try {
            await updateStatus(userId, select.value);
            await loadApplicants();
        } catch (error) {
            alert(error.message || "Unable to update status.");
            select.value = previousStatus;
            select.disabled = false;
        }
    });

    label.appendChild(select);
    card.appendChild(label);

    return card;
}

async function loadApplicants() {
    showMessage("Loading applicants...");

    try {
        const data = await apiRequest(
            `${API_URL}/api/jobs/${encodeURIComponent(jobId)}/applicants`
        );

        if (!Array.isArray(data.applicants)) {
            throw new Error("The server did not return an applicant list.");
        }

        container.replaceChildren();

        if (data.applicants.length === 0) {
            showMessage("No applicants yet.");
            return;
        }

        data.applicants.forEach(applicant => {
            container.appendChild(createApplicantCard(applicant));
        });
    } catch (error) {
        console.error("Unable to load applicants:", error);
        showMessage(`Unable to load applicants: ${error.message}`);
    }
}

if (!token) {
    window.location.replace("login.html");
} else if (!jobId) {
    showMessage("No job was selected. Go back and select a job.");
} else {
    loadApplicants();
}