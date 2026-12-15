/* =========================================
   CAREERCONNECT CANDIDATE DASHBOARD
========================================= */

const API_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname) ? "http://localhost:3000" : "";
const token = localStorage.getItem("token");

let user = null;

try {
    user = JSON.parse(localStorage.getItem("user") || "null");
} catch (error) {
    console.error("Could not read saved user:", error);
}

let selectedJob = null;
let allJobs = [];
let appliedJobs = [];
let applicationsLoaded = false;
let savedJobs = new Set();
let savedJobsLoaded = false;
let lastFocusedElement = null;

const savingJobs = new Set();

const jobsContainer = document.getElementById("jobsContainer");
const searchInput = document.getElementById("searchInput");
const companyFilter = document.getElementById("companyFilter");
const locationFilter = document.getElementById("locationFilter");
const savedOnly = document.getElementById("savedOnly");
const clearFilters = document.getElementById("clearFilters");

const applyModal = document.getElementById("applyModal");
const applyForm = document.getElementById("applyForm");
const submitButton = applyForm.querySelector('button[type="submit"]');

/* =========================================
   USER
========================================= */

if (user?.name) {
    document.getElementById("userName").textContent = user.name;
    document.getElementById("welcomeUser").textContent =
        `Welcome ${user.name} 👋`;
}

/* =========================================
   API HELPER
========================================= */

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
        // Some error responses may not contain JSON.
    }

    if (!response.ok) {
        throw new Error(data.message || `Request failed (${response.status}).`);
    }

    return data;
}

/* =========================================
   LOAD DATA
========================================= */

async function loadJobs() {
    const data = await apiRequest("/api/jobs");

    if (!Array.isArray(data.jobs)) {
        throw new Error("The job list was not returned.");
    }

    allJobs = data.jobs;
}

async function loadMyApplications() {
    const data = await apiRequest("/api/jobs/my/applications");

    if (!data.success || !Array.isArray(data.jobs)) {
        throw new Error("Application status was not returned.");
    }

    appliedJobs = data.jobs.map(job => String(job._id));
    applicationsLoaded = true;
}

async function loadSavedJobs() {
    const data = await apiRequest("/api/jobs/my/saved");

    if (!Array.isArray(data.savedJobs)) {
        throw new Error("The saved jobs list was not returned.");
    }

    savedJobs = new Set(data.savedJobs.map(id => String(id)));
    savedJobsLoaded = true;
    savedOnly.disabled = false;
}

async function initializeDashboard() {
    jobsContainer.textContent = "Loading jobs...";

    try {
        await loadMyApplications();
    } catch (error) {
        applicationsLoaded = false;
        console.error("Unable to load applications:", error);
    }

    try {
        await loadSavedJobs();
    } catch (error) {
        savedJobsLoaded = false;
        savedOnly.disabled = true;
        console.error("Unable to load saved jobs:", error);
    }

    try {
        await loadJobs();
        populateFilters();
        updateStats();
        renderFilteredJobs();
    } catch (error) {
        console.error("Unable to load jobs:", error);
        jobsContainer.textContent = `Unable to load jobs: ${error.message}`;
    }
}

/* =========================================
   JOB CARDS
========================================= */

function createDetail(label, value) {
    const paragraph = document.createElement("p");
    const strong = document.createElement("strong");

    strong.textContent = `${label}: `;

    paragraph.append(
        strong,
        document.createTextNode(String(value || "Not specified"))
    );

    return paragraph;
}

function addNotice(message) {
    const notice = document.createElement("p");
    notice.className = "status-notice";
    notice.setAttribute("role", "status");
    notice.textContent = message;
    jobsContainer.appendChild(notice);
}

function renderJobs(jobs) {
    jobsContainer.replaceChildren();

    if (!applicationsLoaded) {
        addNotice(
            "Could not load your application status. Refresh the page to try again."
        );
    }

    if (!savedJobsLoaded) {
        addNotice(
            "Could not load saved jobs. Refresh the page to try again."
        );
    }

    if (jobs.length === 0) {
        const message = document.createElement("p");
        message.textContent =
            "No jobs found. Try changing your search or filters.";
        jobsContainer.appendChild(message);
        return;
    }

    jobs.forEach(job => {
        const jobId = String(job._id || "");
        const card = document.createElement("article");
        card.className = "job-card";

        const heading = document.createElement("h3");
        heading.textContent = job.title || "Untitled job";

        const description = document.createElement("p");
        description.textContent =
            job.description || "No description provided.";

        const detailsLink = document.createElement("a");
        detailsLink.href =
            `job-details.html?jobId=${encodeURIComponent(jobId)}`;
        detailsLink.textContent = "View Details";
        detailsLink.style.display = "inline-block";
        detailsLink.style.marginRight = "12px";
        detailsLink.style.color = "#1055bb";
        detailsLink.style.fontWeight = "700";

        const applyButton = document.createElement("button");
        applyButton.type = "button";

        const alreadyApplied = appliedJobs.includes(jobId);

        if (!jobId || !applicationsLoaded) {
            applyButton.className = "applied-btn";
            applyButton.textContent = "Application unavailable";
            applyButton.disabled = true;
        } else if (alreadyApplied) {
            applyButton.className = "applied-btn";
            applyButton.textContent = "Already Applied ✓";
            applyButton.disabled = true;
        } else if (job.status === "Closed") {
            applyButton.className = "applied-btn";
            applyButton.textContent = "Job Closed";
            applyButton.disabled = true;
        } else if (job.status !== "Active") {
            applyButton.className = "applied-btn";
            applyButton.textContent = "Application unavailable";
            applyButton.disabled = true;
        } else {
            applyButton.className = "apply-btn";
            applyButton.textContent = "Apply Now";
            applyButton.addEventListener("click", () => {
                openApplyModal(jobId);
            });
        }

        const saveButton = document.createElement("button");
        saveButton.type = "button";
        saveButton.className = "save-btn";

        const isSaved = savedJobs.has(jobId);

        saveButton.textContent = isSaved ? "♥ Saved" : "♡ Save Job";
        saveButton.disabled =
            !savedJobsLoaded || !jobId || savingJobs.has(jobId);

        saveButton.setAttribute("aria-pressed", String(isSaved));

        saveButton.addEventListener("click", async () => {
            if (savingJobs.has(jobId)) return;

            savingJobs.add(jobId);
            saveButton.disabled = true;

            try {
                await apiRequest(
                    `/api/jobs/${encodeURIComponent(jobId)}/save`,
                    { method: isSaved ? "DELETE" : "PUT" }
                );

                if (isSaved) {
                    savedJobs.delete(jobId);
                } else {
                    savedJobs.add(jobId);
                }
            } catch (error) {
                console.error("Unable to update saved job:", error);
                alert(error.message || "Unable to update saved job.");
            } finally {
                savingJobs.delete(jobId);
                renderFilteredJobs();
            }
        });

        card.append(
            heading,
            createDetail("Company", job.company),
            createDetail("Location", job.location),
            createDetail("Salary", job.salary),
            createDetail("Status", job.status || "Unknown"),
            description
        );

        if (jobId) {
            card.appendChild(detailsLink);
        }

        card.append(applyButton, saveButton);
        jobsContainer.appendChild(card);
    });
}

/* =========================================
   SEARCH AND FILTERS
========================================= */

function populateFilters() {
    function fillSelect(select, field, defaultLabel) {
        const previousValue = select.value;

        const values = [...new Set(
            allJobs
                .map(job => String(job[field] || "").trim())
                .filter(Boolean)
        )].sort((a, b) => a.localeCompare(b));

        select.replaceChildren();

        const defaultOption = document.createElement("option");
        defaultOption.value = "";
        defaultOption.textContent = defaultLabel;
        select.appendChild(defaultOption);

        values.forEach(value => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = value;
            select.appendChild(option);
        });

        if (values.includes(previousValue)) {
            select.value = previousValue;
        }
    }

    fillSelect(companyFilter, "company", "All companies");
    fillSelect(locationFilter, "location", "All locations");
}

function renderFilteredJobs() {
    const query = searchInput.value.trim().toLowerCase();
    const company = companyFilter.value;
    const location = locationFilter.value;

    const filteredJobs = allJobs.filter(job => {
        const matchesSearch = [job.title, job.company, job.location].some(
            value => String(value || "").toLowerCase().includes(query)
        );

        const matchesCompany =
            !company || String(job.company || "").trim() === company;

        const matchesLocation =
            !location || String(job.location || "").trim() === location;

        const matchesSaved =
            !savedOnly.checked || savedJobs.has(String(job._id));

        return matchesSearch && matchesCompany && matchesLocation && matchesSaved;
    });

    renderJobs(filteredJobs);
}

searchInput.addEventListener("input", renderFilteredJobs);
companyFilter.addEventListener("change", renderFilteredJobs);
locationFilter.addEventListener("change", renderFilteredJobs);
savedOnly.addEventListener("change", renderFilteredJobs);

clearFilters.addEventListener("click", () => {
    searchInput.value = "";
    companyFilter.value = "";
    locationFilter.value = "";
    savedOnly.checked = false;
    renderFilteredJobs();
});

/* =========================================
   STATISTICS
========================================= */

function updateStats() {
    document.getElementById("totalJobs").textContent =
        allJobs.filter(job => job.status === "Active").length;

    document.getElementById("appliedJobs").textContent =
        applicationsLoaded ? appliedJobs.length : "—";
}

/* =========================================
   APPLICATION MODAL
========================================= */

function openApplyModal(jobId) {
    selectedJob = jobId;
    lastFocusedElement = document.activeElement;

    applyForm.reset();
    applyModal.style.display = "flex";

    document.getElementById("resume").focus();
}

function closeModal() {
    if (submitButton.disabled) return;

    applyModal.style.display = "none";
    selectedJob = null;
    applyForm.reset();

    if (lastFocusedElement && lastFocusedElement.isConnected) {
        lastFocusedElement.focus();
    }
}

applyModal.addEventListener("click", event => {
    if (event.target === applyModal) {
        closeModal();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && selectedJob !== null) {
        closeModal();
    }
});

/* =========================================
   SUBMIT APPLICATION
========================================= */

applyForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!selectedJob || submitButton.disabled) return;

    const resume = document.getElementById("resume").files[0];
    const coverLetter = document.getElementById("coverLetter").value.trim();

    if (!resume) {
        alert("Please select your resume.");
        return;
    }
    if (resume.size > 4 * 1024 * 1024) {
    alert("Your resume must be 4 MB or smaller.");
        return;
    }

    const formData = new FormData();
    formData.append("resume", resume);
    formData.append("coverLetter", coverLetter);

    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";

    let applicationSucceeded = false;

    try {
        const data = await apiRequest(
            `/api/jobs/${encodeURIComponent(selectedJob)}/apply`,
            {
                method: "POST",
                body: formData
            }
        );

        applicationSucceeded = true;
        alert(data.message || "Application submitted successfully.");

        try {
            await loadMyApplications();
        } catch (error) {
            applicationsLoaded = false;
            console.error("Unable to refresh applications:", error);
        }

        updateStats();
        renderFilteredJobs();
    } catch (error) {
        console.error("Unable to apply:", error);
        alert(error.message || "Unable to submit your application.");
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Submit Application";

        if (applicationSucceeded) {
            closeModal();
        }
    }
});

/* =========================================
   LOGOUT AND INITIAL LOAD
========================================= */

document.getElementById("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.replace("login.html");
});

if (!token) {
    window.location.replace("login.html");
} else {
    initializeDashboard();
}