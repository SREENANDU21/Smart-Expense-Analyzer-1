document.addEventListener('DOMContentLoaded', () => {
    // Initialization
    initTheme();
    setDefaultDate();
    fetchAnalytics();
    fetchAlerts();
    fetchExpenses();

    // Event Listeners
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    document.getElementById('expenseForm').addEventListener('submit', handleAddExpense);
    
    // AI Classification Debounce
    const descriptionInput = document.getElementById('description');
    let typingTimer;
    descriptionInput.addEventListener('input', () => {
        clearTimeout(typingTimer);
        if (descriptionInput.value.length > 2) {
            document.getElementById('aiIndicator').style.display = 'flex';
            typingTimer = setTimeout(() => {
                predictCategory(descriptionInput.value);
            }, 800);
        } else {
            document.getElementById('aiIndicator').style.display = 'none';
        }
    });
});

// Theme Management
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.body.className = savedTheme + '-theme';
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const isDark = document.body.classList.contains('dark-theme');
    const newTheme = isDark ? 'light' : 'dark';
    
    document.body.classList.remove('dark-theme', 'light-theme');
    document.body.classList.add(newTheme + '-theme');
    
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
    
    // Redraw charts with new theme colors
    if(window.trendChartInstance) window.trendChartInstance.destroy();
    if(window.categoryChartInstance) window.categoryChartInstance.destroy();
    fetchAnalytics();
}

function updateThemeIcon(theme) {
    const icon = document.querySelector('#themeToggle i');
    if (theme === 'dark') {
        icon.className = 'fa-solid fa-sun';
    } else {
        icon.className = 'fa-solid fa-moon';
    }
}

// Global Chart Utils
function getChartColors() {
    const isDark = document.body.classList.contains('dark-theme');
    return {
        text: isDark ? '#f8fafc' : '#0f172a',
        grid: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'
    };
}

// Form Functions
function setDefaultDate() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('date').value = today;
}

async function predictCategory(description) {
    try {
        const response = await fetch('/api/predict_category', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ description })
        });
        const data = await response.json();
        
        if (data.category) {
            const categorySelect = document.getElementById('category');
            categorySelect.value = data.category;
            
            // Highlight effect to show AI worked
            categorySelect.style.borderColor = 'var(--primary-color)';
            categorySelect.style.boxShadow = '0 0 0 3px rgba(99, 102, 241, 0.2)';
            setTimeout(() => {
                categorySelect.style.borderColor = '';
                categorySelect.style.boxShadow = '';
            }, 1000);
        }
    } catch (error) {
        console.error('Error predicting category:', error);
    } finally {
        document.getElementById('aiIndicator').style.display = 'none';
    }
}

async function handleAddExpense(e) {
    e.preventDefault();
    
    const btn = document.getElementById('submitBtn');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving...';
    btn.disabled = true;

    const expenseData = {
        date: document.getElementById('date').value,
        amount: parseFloat(document.getElementById('amount').value),
        description: document.getElementById('description').value,
        category: document.getElementById('category').value
    };

    try {
        const response = await fetch('/api/expenses', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(expenseData)
        });

        const msgDiv = document.getElementById('formMessage');
        if (response.ok) {
            msgDiv.textContent = 'Expense added successfully!';
            msgDiv.className = 'form-message msg-success';
            document.getElementById('expenseForm').reset();
            setDefaultDate();
            
            // Refresh Dashboard
            fetchAnalytics();
            fetchAlerts();
            fetchExpenses();
        } else {
            throw new Error('Failed to add expense');
        }
        
        setTimeout(() => msgDiv.textContent = '', 3000);
    } catch (error) {
        const msgDiv = document.getElementById('formMessage');
        msgDiv.textContent = 'Error saving expense. Try again.';
        msgDiv.className = 'form-message msg-error';
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

// Data Fetching and Rendering
async function fetchExpenses() {
    try {
        const response = await fetch('/api/expenses');
        const expenses = await response.json();
        
        const tbody = document.getElementById('expensesList');
        tbody.innerHTML = '';
        
        if (expenses.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);">No expenses recorded yet.</td></tr>';
            return;
        }

        expenses.slice(0, 10).forEach(exp => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${new Date(exp.date).toLocaleDateString()}</td>
                <td>${exp.description}</td>
                <td><span class="category-tag">${exp.category}</span></td>
                <td class="amount-col">₹${exp.amount.toFixed(2)}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('Error fetching expenses:', error);
    }
}

async function fetchAnalytics() {
    try {
        const response = await fetch('/api/analytics');
        const data = await response.json();
        
        // Update Widgets
        document.getElementById('totalMonthly').textContent = `₹${data.total_monthly.toLocaleString('en-IN')}`;
        document.getElementById('highestCategory').textContent = data.highest_category || 'None';
        
        // Fetch Prediction
        const predResponse = await fetch('/api/predict_expense');
        const predData = await predResponse.json();
        document.getElementById('predictedExpense').textContent = `₹${predData.expected_expense.toLocaleString('en-IN', {maximumFractionDigits:0})}`;

        // Render Charts
        if(Object.keys(data.category_breakdown).length > 0) {
            renderCategoryChart(data.category_breakdown);
        }
        
        // For line chart we simulate monthly trend from total (in real app, use grouped API data)
        renderTrendChart();

    } catch (error) {
        console.error('Error fetching analytics:', error);
    }
}

async function fetchAlerts() {
    try {
        const response = await fetch('/api/alerts');
        const data = await response.json();
        
        const alertsContainer = document.getElementById('alertsContainer');
        alertsContainer.innerHTML = '';
        
        if (data.alerts && data.alerts.length > 0) {
            alertsContainer.style.display = 'flex';
            data.alerts.forEach(alertText => {
                const div = document.createElement('div');
                div.className = `alert ${alertText.includes('AI') ? 'ai-alert' : ''}`;
                const icon = alertText.includes('AI') ? 'fa-wand-magic-sparkles' : 'fa-triangle-exclamation';
                div.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${alertText}</span>`;
                alertsContainer.appendChild(div);
            });
        } else {
            alertsContainer.style.display = 'none';
        }
    } catch (error) {
        console.error('Error fetching alerts:', error);
    }
}

// Chart Renderers
function renderCategoryChart(categoriesData) {
    const ctx = document.getElementById('categoryChart').getContext('2d');
    const colors = getChartColors();
    
    const bgColors = [
        '#6366f1', // Indigo
        '#ec4899', // Pink
        '#10b981', // Emerald
        '#f59e0b', // Amber
        '#3b82f6', // Blue
        '#8b5cf6'  // Purple
    ];

    if(window.categoryChartInstance) {
        window.categoryChartInstance.destroy();
    }

    window.categoryChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(categoriesData),
            datasets: [{
                data: Object.values(categoriesData),
                backgroundColor: bgColors,
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: colors.text, padding: 20, font: { family: "'Outfit', sans-serif" } }
                }
            },
            cutout: '70%'
        }
    });
}

function renderTrendChart() {
    // Note: Since we don't have a specific API for historical monthly trends in app.py to keep it simple,
    // we will fetch all expenses and group them here by month.
    fetch('/api/expenses').then(res => res.json()).then(expenses => {
        const monthlyData = {};
        
        expenses.forEach(exp => {
            const date = new Date(exp.date);
            const monthYear = `${date.toLocaleString('default', { month: 'short' })} ${date.getFullYear()}`;
            monthlyData[monthYear] = (monthlyData[monthYear] || 0) + exp.amount;
        });

        // Sort by date (chronological)
        const sortedMonths = Object.keys(monthlyData).sort((a, b) => {
            return new Date(a) - new Date(b);
        });

        // Keep last 6 months
        const labels = sortedMonths.slice(-6);
        const data = labels.map(label => monthlyData[label]);

        // Add predicted next month
        const nextMonth = new Date();
        nextMonth.setMonth(nextMonth.getMonth() + 1);
        const nextMonthStr = `${nextMonth.toLocaleString('default', { month: 'short' })} (Predicted)`;
        
        const predictedVal = document.getElementById('predictedExpense').textContent.replace('₹', '').replace(/,/g, '');
        
        labels.push(nextMonthStr);
        data.push(parseFloat(predictedVal) || 0);

        const ctx = document.getElementById('trendChart').getContext('2d');
        const colors = getChartColors();

        if(window.trendChartInstance) {
            window.trendChartInstance.destroy();
        }

        const gradient = ctx.createLinearGradient(0, 0, 0, 400);
        gradient.addColorStop(0, 'rgba(99, 102, 241, 0.5)');
        gradient.addColorStop(1, 'rgba(99, 102, 241, 0.0)');

        window.trendChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Monthly Expense',
                    data: data,
                    borderColor: '#6366f1',
                    backgroundColor: gradient,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#ec4899',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: colors.grid, drawBorder: false },
                        ticks: { color: colors.text, font: { family: "'Outfit', sans-serif" } }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: colors.text, font: { family: "'Outfit', sans-serif" } }
                    }
                }
            }
        });
    });
}
