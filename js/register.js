const API_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname) ? "http://localhost:3000" : "";

const registerForm = document.getElementById("registerForm");

registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("name").value;
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {

        const response = await fetch(`${API_URL}/api/auth/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name,
                email,
                password
            })
        });

        const data = await response.json();

        console.log(data);

        if(response.ok){
            alert("Register Successful ✅");
            window.location.href = "login.html";
        }
        else{
            alert(data.message || "Registration failed");
        }

    } catch(error){
        console.log(error);
        alert("Server Error");
    }

});