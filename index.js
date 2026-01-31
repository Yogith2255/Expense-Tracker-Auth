const form = document.getElementById("expense-form");
const totalElement = document.getElementById("total");
let expenseChart = null;
let expenses = [];

/**
 * FETCH DATA FROM SERVER
 * Loads the expenses for the currently logged-in user from the SQL database.
 */
async function loadExpenses() {
    try {
        const response = await fetch('/api/expenses');
        if (response.ok) {
            expenses = await response.json();
            renderExpenses();
            updateTotal();
            updateChart();
        } else {
            console.error("Failed to fetch expenses");
        }
    } catch (error) {
        console.error("Error loading expenses:", error);
    }
}

/**
 * ADD EXPENSE
 * Sends a POST request to the Flask server to save a new expense to the database.
 */
form.addEventListener("submit", async function(event) {
    event.preventDefault();

    const amount = Number(document.getElementById("expenseamount").value);
    const category = document.getElementById("category").value;
    const dateInput = document.getElementById("date").value;

    if (!isValidDate(dateInput)) {
        alert("Please enter a valid date in DD-MM-YYYY format");
        return;
    }

    const newExpense = { amount, category, date: dateInput };

    try {
        const response = await fetch('/api/expenses', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newExpense)
        });

        if (response.ok) {
            form.reset();
            loadExpenses(); // Refresh the list from the database
        }
    } catch (error) {
        console.error("Error adding expense:", error);
    }
});

/**
 * DELETE EXPENSE
 * Sends a DELETE request to the server for a specific expense ID.
 */
async function deleteExp(id) {
    try {
        const response = await fetch(`/api/expenses/${id}`, {
            method: 'DELETE'
        });
        if (response.ok) {
            loadExpenses(); // Refresh the list
        }
    } catch (error) {
        console.error("Error deleting expense:", error);
    }
}

/**
 * RENDER UI
 * Displays the expenses grouped by category with toggleable lists.
 */
function renderExpenses() {
    const container = document.getElementById("category-list");
    container.innerHTML = "";

    const grouped = {};
    expenses.forEach(exp => {
        if (!grouped[exp.category]) grouped[exp.category] = [];
        grouped[exp.category].push(exp);
    });

    Object.keys(grouped).forEach(category => {
        const categoryDiv = document.createElement("div");
        categoryDiv.className = "mb-3";

        const header = document.createElement("div");
        header.className = "d-flex justify-content-between align-items-center category-header";
        header.innerHTML = `<strong>${category}</strong> <span>▼</span>`;

        const list = document.createElement("div");
        list.className = "category-items";
        list.style.display = "none";

        grouped[category].forEach((exp) => {
            const item = document.createElement("div");
            item.className = "expense-row";
            item.innerHTML = `
                <span class="expense-date">${exp.date}</span>
                <span class="expense-amount">₹${exp.amount}</span>
                <button class="btn btn-sm btn-danger" onclick="deleteExp(${exp.id})">Delete</button>
            `;
            list.appendChild(item);
        });

        header.onclick = () => {
            list.style.display = list.style.display === "none" ? "block" : "none";
        };

        categoryDiv.append(header, list);
        container.appendChild(categoryDiv);
    });
}

function updateTotal() {
    const total = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    totalElement.textContent = `₹${total}`;
    
    // Trigger the animation defined in your CSS
    totalElement.classList.remove("total-animate");
    void totalElement.offsetWidth; 
    totalElement.classList.add("total-animate");
}

function isValidDate(dateStr) {
    const regex = /^\d{2}-\d{2}-\d{4}$/;
    if (!regex.test(dateStr)) return false;
    const [day, month, year] = dateStr.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
const dateInput = document.getElementById("date");

dateInput.addEventListener("input", function (e) {
    // Remove any non-digit characters the user might try to type
    let value = e.target.value.replace(/\D/g, "");
    
    // Limit the input to 8 digits (DDMMYYYY)
    if (value.length > 8) value = value.slice(0, 8);

    // Format the string based on length
    let formattedValue = "";
    if (value.length > 0) {
        // Add first 2 digits (DD)
        formattedValue = value.slice(0, 2);
        if (value.length > 2) {
            // Add hyphen and next 2 digits (MM)
            formattedValue += "-" + value.slice(2, 4);
        }
        if (value.length > 4) {
            // Add second hyphen and remaining digits (YYYY)
            formattedValue += "-" + value.slice(4, 8);
        }
    }

    // Update the input field with the formatted string
    e.target.value = formattedValue;
});

/**
 * CHART LOGIC
 * Updates the doughnut chart using Chart.js based on current expense data.
 */
function updateChart() {
    const chartArea = document.getElementById("chart-area");

    if (expenses.length === 0) {
        chartArea.innerHTML = `
            <div class="empty-state">
                <h4>📊 Expense Insights</h4>
                <p>Add expenses to unlock visual tracking.</p>
            </div>`;
        return;
    }

    chartArea.innerHTML = `<div class="chart-container"><canvas id="expenseChart"></canvas></div>`;
    const ctx = document.getElementById("expenseChart").getContext("2d");

    const categoryTotals = {};
    expenses.forEach(exp => {
        categoryTotals[exp.category] = (categoryTotals[exp.category] || 0) + exp.amount;
    });

    if (expenseChart) expenseChart.destroy();

    expenseChart = new Chart(ctx, {
        type: "doughnut",
        data: {
            labels: Object.keys(categoryTotals),
            datasets: [{
                data: Object.values(categoryTotals),
                backgroundColor: ["#ff6384", "#36a2eb", "#ffcd56", "#4bc0c0", "#9966ff", "#ff9f40"]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: "bottom", labels: { color: "#f8fafc" } }
            }
        }
    });
}

// Initial load when the page opens
loadExpenses();