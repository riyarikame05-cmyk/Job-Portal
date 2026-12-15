const API_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname) ? "http://localhost:3000" : "";
const token = localStorage.getItem("token");

let user = null;

try {
    user = JSON.parse(localStorage.getItem("user") || "null");
} catch (error) {
    console.error("Could not read saved user:", error);
}

let allJobs = [];
let editingJobId = null;

const jobForm = document.getElementById("jobForm");
const jobsContainer = document.getElementById("jobsContainer");
const searchInput = document.getElementById("searchInput");
const submitButton = jobForm.querySelector('button[type="submit"]');

const fields = ["title", "company", "location", "salary", "description"];

const cancelEditButton = document.createElement("button");
cancelEditButton.type = "button";
cancelEditButton.textContent = "Cancel Edit";
cancelEditButton.hidden = true;
cancelEditButton.addEventListener("click", resetJobForm);
jobForm.appendChild(cancelEditButton);

/* ================= API ================= */

async function apiRequest(path, options = {}) {
    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
            ...options.headers,
            Authorization: `Bearer ${token}`
        }
    });

    let data = {};

    try {
        data = await response.json();
    } catch {
        // Some responses may not contain JSON.
    }

    if (!response.ok) {
        throw new Error(data.message || `Request failed (${response.status}).`);
    }

    return data;
}

/* ================= LOAD JOBS ================= */

async function loadJobs() {
    jobsContainer.textContent = "Loading jobs...";

    try {
        const data = await apiRequest("/api/jobs/recruiter/mine");

        if (!Array.isArray(data.jobs)) {
            throw new Error("The server did not return a job list.");
        }

        allJobs = data.jobs;
        updateStats();
        renderFilteredJobs();
    } catch (error) {
        console.error("Unable to load jobs:", error);
        jobsContainer.textContent = `Unable to load jobs: ${error.message}`;
    }
}

/* ================= DISPLAY JOBS ================= */

function createDetail(label, value) {
    const paragraph = document.createElement("p");
    const bold = document.createElement("b");

    bold.textContent = `${label}: `;
    paragraph.append(
        bold,
        document.createTextNode(String(value || "Not specified"))
    );

    return paragraph;
}

function createActionButton(text, className, handler) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = text;
    button.addEventListener("click", handler);
    return button;
}

function renderJobs(jobs) {
    jobsContainer.replaceChildren();

    if (jobs.length === 0) {
        const message = document.createElement("p");
        message.textContent = searchInput.value.trim()
            ? "No jobs match your search."
            : "No jobs posted yet. Post your first job above.";
        jobsContainer.appendChild(message);
        return;
    }

    jobs.forEach(job => {
        const card = document.createElement("article");
        card.className = "job-card";

        const title = document.createElement("h3");
        title.textContent = job.title || "Untitled job";

        const description = document.createElement("p");
        description.textContent =
            job.description || "No description provided.";

        const actions = document.createElement("div");
        actions.className = "job-actions";

        const applicantCount = Number.isInteger(job.applicantCount)
            ? job.applicantCount
            : null;

        const applicantsLabel = applicantCount === null
            ? "Applicants"
            : `Applicants (${applicantCount})`;

        const isClosed = job.status === "Closed";

        actions.append(
            createActionButton("Edit", "edit-btn", () => editJob(job._id)),
            createActionButton("Delete", "delete-btn", () => deleteJob(job._id)),
            createActionButton(
                applicantsLabel,
                "applicants-btn",
                () => viewApplicants(job._id)
            ),
            createActionButton(
                isClosed ? "Reopen Job" : "Close Job",
                "edit-btn",
                () => changeJobStatus(
                    job._id,
                    isClosed ? "Active" : "Closed"
                )
            )
        );

        card.append(
            title,
            createDetail("Company", job.company),
            createDetail("Location", job.location),
            createDetail("Salary", job.salary),
            createDetail("Status", job.status || "Unknown"),
            description,
            actions
        );

        jobsContainer.appendChild(card);
    });
}

/* ================= CLOSE OR REOPEN ================= */

async function changeJobStatus(id, status) {
    const question = status === "Closed"
        ? "Close this job? New applications will no longer be accepted."
        : "Reopen this job for applications?";

    if (!confirm(question)) return;

    try {
        const data = await apiRequest(
            `/api/jobs/${encodeURIComponent(id)}/status`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ status })
            }
        );

        alert(data.message || "Job status updated.");
        await loadJobs();
    } catch (error) {
        console.error("Unable to update job status:", error);
        alert(error.message || "Unable to update job status.");
    }
}

/* ================= CREATE AND EDIT ================= */

jobForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (submitButton.disabled) return;

    const jobData = {};

    fields.forEach(field => {
        jobData[field] = document.getElementById(field).value.trim();
    });

    if (fields.some(field => !jobData[field])) {
        alert("Please fill in all job fields.");
        return;
    }

    const wasEditing = editingJobId !== null;
    const path = wasEditing
        ? `/api/jobs/${encodeURIComponent(editingJobId)}`
        : "/api/jobs";

    submitButton.disabled = true;
    submitButton.textContent = wasEditing ? "Saving..." : "Publishing...";

    try {
        const data = await apiRequest(path, {
            method: wasEditing ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(jobData)
        });

        alert(data.message || (wasEditing
            ? "Job updated successfully."
            : "Job posted successfully."));

        resetJobForm();
        await loadJobs();
    } catch (error) {
        console.error("Unable to save job:", error);
        alert(error.message || "Unable to save job.");
    } finally {
        submitButton.disabled = false;
        updateFormButton();
    }
});

function editJob(id) {
    const job = allJobs.find(item => String(item._id) === String(id));

    if (!job) {
        alert("Job not found. Please refresh the page.");
        return;
    }

    editingJobId = id;

    fields.forEach(field => {
        document.getElementById(field).value = job[field] ?? "";
    });

    updateFormButton();
    jobForm.scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("title").focus({ preventScroll: true });
}

function updateFormButton() {
    submitButton.textContent = editingJobId ? "Save Changes" : "Publish Job";
    cancelEditButton.hidden = !editingJobId;
}

function resetJobForm() {
    editingJobId = null;
    jobForm.reset();
    updateFormButton();
}

/* ================= DELETE ================= */

async function deleteJob(id) {
    if (!confirm("Are you sure you want to delete this job?")) return;

    try {
        const data = await apiRequest(
            `/api/jobs/${encodeURIComponent(id)}`,
            { method: "DELETE" }
        );

        if (String(editingJobId) === String(id)) {
            resetJobForm();
        }

        alert(data.message || "Job deleted successfully.");
        await loadJobs();
    } catch (error) {
        console.error("Unable to delete job:", error);
        alert(error.message || "Unable to delete job.");
    }
}

/* ================= APPLICANTS ================= */

function viewApplicants(jobId) {
    window.location.href =
        `applicants.html?jobId=${encodeURIComponent(jobId)}`;
}

/* ================= SEARCH AND STATS ================= */

function renderFilteredJobs() {
    const query = searchInput.value.trim().toLowerCase();

    const filteredJobs = allJobs.filter(job =>
        [job.title, job.company, job.location].some(value =>
            String(value || "").toLowerCase().includes(query)
        )
    );

    renderJobs(filteredJobs);
}

searchInput.addEventListener("input", renderFilteredJobs);

function updateStats() {
    document.getElementById("totalJobs").textContent = allJobs.length;

    const countsAvailable = allJobs.every(
        job => Number.isInteger(job.applicantCount)
    );

    document.getElementById("totalApplicants").textContent =
        countsAvailable
            ? allJobs.reduce((total, job) => total + job.applicantCount, 0)
            : "—";

    document.getElementById("activeJobs").textContent =
        allJobs.filter(job => job.status === "Active").length;

    document.getElementById("savedJobs").textContent = "—";
}

/* ================= LOGOUT AND INITIAL LOAD ================= */

document.getElementById("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.replace("login.html");
});

if (!token || !user?.id) {
    window.location.replace("login.html");
} else {
    document.getElementById("userName").textContent =
        user.name || "Recruiter";

    document.getElementById("welcomeUser").textContent =
        `Welcome ${user.name || "Recruiter"} 👋`;

    loadJobs();
}