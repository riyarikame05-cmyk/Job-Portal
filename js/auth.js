const API_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://localhost:3000"
    : "";

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const message = document.getElementById("formMessage");

function showMessage(text, success = false) {
    message.textContent = text;
    message.classList.toggle("success", success);
}

async function authRequest(path, body) {
    const response = await fetch(`${API_URL}${path}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("The server returned an invalid response.");
    }

    if (!response.ok) {
        throw new Error(data.message || "Request failed. Please try again.");
    }

    return data;
}

// Show or hide the password.
const toggleButton = document.querySelector(".toggle-password");

if (toggleButton) {
    toggleButton.addEventListener("click", () => {
        const input = document.getElementById("password");
        const showing = input.type === "password";

        input.type = showing ? "text" : "password";
        toggleButton.textContent = showing ? "Hide" : "Show";
        toggleButton.setAttribute(
            "aria-label",
            showing ? "Hide password" : "Show password"
        );
        toggleButton.setAttribute("aria-pressed", String(showing));
    });
}

if (registerForm) {
    registerForm.addEventListener("submit", async event => {
        event.preventDefault();

        const button = registerForm.querySelector('button[type="submit"]');
        if (button.disabled) return;

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const role = document.getElementById("role").value;

        if (!name || !email || !password) {
            showMessage("Please fill in all fields.");
            return;
        }

        button.disabled = true;
        button.textContent = "Creating account...";
        showMessage("");

        try {
            await authRequest("/api/auth/register", {
                name,
                email,
                password,
                role
            });

            // Tell the login page to display a success message.
            sessionStorage.setItem("registrationSuccess", "1");
            window.location.href = "login.html";
        } catch (error) {
            console.error("Registration error:", error);
            showMessage(error.message || "Unable to connect to the server.");
        } finally {
            button.disabled = false;
            button.textContent = "Create account";
        }
    });
}

if (loginForm) {
    if (sessionStorage.getItem("registrationSuccess")) {
        showMessage("Account created! Please log in.", true);
        sessionStorage.removeItem("registrationSuccess");
    }

    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        const button = loginForm.querySelector('button[type="submit"]');
        if (button.disabled) return;

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        if (!email || !password) {
            showMessage("Please enter your email and password.");
            return;
        }

        button.disabled = true;
        button.textContent = "Logging in...";
        showMessage("");

        try {
            const data = await authRequest("/api/auth/login", {
                email,
                password
            });

            if (!data.token || !data.user) {
                throw new Error("The server returned an incomplete login response.");
            }

            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(data.user));

            window.location.href = data.user.role === "Recruiter"
                ? "recruiter-dashboard.html"
                : "candidate-dashboard.html";
        } catch (error) {
            console.error("Login error:", error);
            showMessage(error.message || "Unable to connect to the server.");
        } finally {
            button.disabled = false;
            button.textContent = "Log in";
        }
    });
}