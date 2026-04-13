document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('reminderForm');
    const titleInput = document.getElementById('title');
    const descInput = document.getElementById('description');
    const dateInput = document.getElementById('date');
    const timeInput = document.getElementById('time');
    const priorityInput = document.getElementById('priority');
    const remindersList = document.getElementById('remindersList');
    const emptyState = document.getElementById('emptyState');
    const currentDateEl = document.getElementById('currentDate');
    const notification = document.getElementById('notification');
    const notificationText = document.getElementById('notificationText');
    const notificationClose = document.getElementById('notificationClose');
    const filterButtons = document.querySelectorAll('.filter');

    let reminders = JSON.parse(localStorage.getItem('reminders')) || [];
    let currentFilter = 'all';
    let notifiedIds = new Set(JSON.parse(localStorage.getItem('notifiedIds')) || []);

    // Display current date
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    currentDateEl.textContent = now.toLocaleDateString('es-ES', options);

    // Set default date/time to now
    const today = now.toISOString().split('T')[0];
    dateInput.value = today;
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    timeInput.value = `${hours}:${minutes}`;

    // Save reminders to localStorage
    function save() {
        localStorage.setItem('reminders', JSON.stringify(reminders));
        localStorage.setItem('notifiedIds', JSON.stringify([...notifiedIds]));
    }

    // Show notification
    function showNotification(message) {
        notificationText.textContent = message;
        notification.classList.add('show');
        setTimeout(() => {
            notification.classList.remove('show');
        }, 5000);
    }

    notificationClose.addEventListener('click', () => {
        notification.classList.remove('show');
    });

    // Format date/time for display
    function formatDateTime(dateStr, timeStr) {
        const date = new Date(`${dateStr}T${timeStr}`);
        const dayOpts = { day: 'numeric', month: 'short', year: 'numeric' };
        const day = date.toLocaleDateString('es-ES', dayOpts);
        const time = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
        return `${day} - ${time}`;
    }

    // Check if reminder is overdue
    function isOverdue(dateStr, timeStr) {
        const reminderDate = new Date(`${dateStr}T${timeStr}`);
        return reminderDate < new Date();
    }

    // Priority labels
    const priorityLabels = {
        low: 'Baja',
        medium: 'Media',
        high: 'Alta'
    };

    // Render reminders
    function render() {
        const filtered = reminders.filter(r => {
            if (currentFilter === 'pending') return !r.completed;
            if (currentFilter === 'completed') return r.completed;
            return true;
        });

        // Sort: incomplete first, then by date
        filtered.sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            const dateA = new Date(`${a.date}T${a.time}`);
            const dateB = new Date(`${b.date}T${b.time}`);
            return dateA - dateB;
        });

        if (filtered.length === 0) {
            remindersList.innerHTML = '';
            const msg = currentFilter === 'all'
                ? 'No hay recordatorios. Agrega uno nuevo.'
                : currentFilter === 'pending'
                    ? 'No hay recordatorios pendientes.'
                    : 'No hay recordatorios completados.';
            remindersList.innerHTML = `<p class="empty-state">${msg}</p>`;
            return;
        }

        remindersList.innerHTML = filtered.map(r => {
            const overdue = !r.completed && isOverdue(r.date, r.time);
            return `
                <div class="reminder-card ${r.completed ? 'completed' : ''}" data-id="${r.id}">
                    <div class="reminder-top">
                        <button class="reminder-check" onclick="toggleComplete('${r.id}')" title="${r.completed ? 'Marcar pendiente' : 'Marcar completado'}">
                            ${r.completed ? '&#10003;' : ''}
                        </button>
                        <div class="reminder-content">
                            <div class="reminder-title">${escapeHtml(r.title)}</div>
                            ${r.description ? `<div class="reminder-desc">${escapeHtml(r.description)}</div>` : ''}
                            <div class="reminder-meta">
                                <span class="reminder-datetime">${formatDateTime(r.date, r.time)}</span>
                                <span class="priority-badge priority-${r.priority}">${priorityLabels[r.priority]}</span>
                                ${overdue ? '<span class="overdue-badge">Vencido</span>' : ''}
                            </div>
                        </div>
                        <button class="reminder-delete" onclick="deleteReminder('${r.id}')" title="Eliminar">&times;</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Escape HTML to prevent XSS
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Add reminder
    form.addEventListener('submit', (e) => {
        e.preventDefault();

        const reminder = {
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
            title: titleInput.value.trim(),
            description: descInput.value.trim(),
            date: dateInput.value,
            time: timeInput.value,
            priority: priorityInput.value,
            completed: false,
            createdAt: new Date().toISOString()
        };

        reminders.push(reminder);
        save();
        render();

        // Reset form
        titleInput.value = '';
        descInput.value = '';
        priorityInput.value = 'medium';
        titleInput.focus();

        showNotification(`Recordatorio "${reminder.title}" agregado`);
    });

    // Toggle complete
    window.toggleComplete = function (id) {
        const reminder = reminders.find(r => r.id === id);
        if (reminder) {
            reminder.completed = !reminder.completed;
            save();
            render();
        }
    };

    // Delete reminder
    window.deleteReminder = function (id) {
        const reminder = reminders.find(r => r.id === id);
        reminders = reminders.filter(r => r.id !== id);
        notifiedIds.delete(id);
        save();
        render();
        if (reminder) {
            showNotification(`"${reminder.title}" eliminado`);
        }
    };

    // Filter buttons
    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            render();
        });
    });

    // Check for due reminders every 30 seconds
    function checkDueReminders() {
        const now = new Date();
        reminders.forEach(r => {
            if (r.completed || notifiedIds.has(r.id)) return;
            const reminderDate = new Date(`${r.date}T${r.time}`);
            const diff = reminderDate - now;
            // Notify if due within the next 60 seconds or just passed
            if (diff <= 60000 && diff > -60000) {
                showNotification(`Recordatorio: ${r.title}`);
                notifiedIds.add(r.id);
                save();

                // Browser notification if permitted
                if (Notification.permission === 'granted') {
                    new Notification('Recordatorio', {
                        body: r.title,
                        icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🔔</text></svg>'
                    });
                }
            }
        });
    }

    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }

    setInterval(checkDueReminders, 30000);
    checkDueReminders();

    // Initial render
    render();
});
