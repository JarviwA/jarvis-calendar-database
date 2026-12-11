// State Aplikasi
let currentDate = new Date();
let selectedDateStr = formatDateKey(new Date());
let eventsData = [];

// Default Apps Script Web App URL (bisa diganti di setting)
let SCRIPT_URL = localStorage.getItem('jarvis_script_url') || 'https://script.google.com/macros/s/AKfycbw.../exec';

// DOM Elements
const monthYearDisplay = document.getElementById('monthYearDisplay');
const daysGrid = document.getElementById('daysGrid');
const eventsList = document.getElementById('eventsList');
const selectedDateTitle = document.getElementById('selectedDateTitle');
const syncStatus = document.getElementById('statusText');
const eventModal = document.getElementById('eventModal');
const configModal = document.getElementById('configModal');
const eventForm = document.getElementById('eventForm');

// Init
document.addEventListener('DOMContentLoaded', () => {
    renderCalendar();
    fetchEventsFromSheets();

    document.getElementById('prevMonth').addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() - 1);
        renderCalendar();
    });

    document.getElementById('nextMonth').addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() + 1);
        renderCalendar();
    });

    document.getElementById('addEventBtn').addEventListener('click', () => openEventModal());
    document.getElementById('closeModal').addEventListener('click', closeEventModal);
    document.getElementById('cancelModal').addEventListener('click', closeEventModal);
    
    document.getElementById('configBtn').addEventListener('click', () => {
        document.getElementById('scriptUrlInput').value = SCRIPT_URL;
        configModal.classList.add('active');
    });
    document.getElementById('closeConfigModal').addEventListener('click', () => configModal.classList.remove('active'));
    document.getElementById('cancelConfig').addEventListener('click', () => configModal.classList.remove('active'));
    
    document.getElementById('saveConfigBtn').addEventListener('click', () => {
        const val = document.getElementById('scriptUrlInput').value.trim();
        if (val) {
            SCRIPT_URL = val;
            localStorage.setItem('jarvis_script_url', SCRIPT_URL);
            configModal.classList.remove('active');
            fetchEventsFromSheets();
        }
    });

    document.getElementById('syncBtn').addEventListener('click', fetchEventsFromSheets);

    eventForm.addEventListener('submit', handleSaveEvent);
});

function formatDateKey(date) {
    const d = new Date(date);
    let month = '' + (d.getMonth() + 1);
    let day = '' + d.getDate();
    const year = d.getFullYear();

    if (month.length < 2) month = '0' + month;
    if (day.length < 2) day = '0' + day;

    return [year, month, day].join('-');
}

function renderCalendar() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    monthYearDisplay.textContent = `${monthNames[month]} ${year}`;

    daysGrid.innerHTML = '';

    const firstDayIndex = new Date(year, month, 1).getDay();
    const lastDay = new Date(year, month + 1, 0).getDate();
    const prevLastDay = new Date(year, month, 0).getDate();

    // Previous month days
    for (let i = firstDayIndex; i > 0; i--) {
        const dayNum = prevLastDay - i + 1;
        const prevDate = new Date(year, month - 1, dayNum);
        createDayCell(prevDate, true);
    }

    // Current month days
    for (let i = 1; i <= lastDay; i++) {
        const currDate = new Date(year, month, i);
        createDayCell(currDate, false);
    }

    // Next month days to fill grid (42 cells total)
    const totalCells = daysGrid.children.length;
    const remainingCells = totalCells <= 35 ? 35 - totalCells : 42 - totalCells;
    for (let i = 1; i <= remainingCells; i++) {
        const nextDate = new Date(year, month + 1, i);
        createDayCell(nextDate, true);
    }

    renderEventsForSelectedDate();
}

function createDayCell(dateObj, isOtherMonth) {
    const dateStr = formatDateKey(dateObj);
    const cell = document.createElement('div');
    cell.className = 'day-cell';
    if (isOtherMonth) cell.classList.add('other-month');

    const todayStr = formatDateKey(new Date());
    if (dateStr === todayStr) cell.classList.add('today');
    if (dateStr === selectedDateStr) cell.classList.add('selected');

    cell.textContent = dateObj.getDate();

    // Check if event exists on this date
    const hasEvent = eventsData.some(e => e.date === dateStr);
    if (hasEvent) {
        const dot = document.createElement('div');
        dot.className = 'dot-event';
        cell.appendChild(dot);
    }

    cell.addEventListener('click', () => {
        selectedDateStr = dateStr;
        renderCalendar();
    });

    daysGrid.appendChild(cell);
}

function renderEventsForSelectedDate() {
    selectedDateTitle.textContent = `Agenda: ${selectedDateStr}`;
    const filtered = eventsData.filter(e => e.date === selectedDateStr);

    eventsList.innerHTML = '';
    if (filtered.length === 0) {
        eventsList.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-calendar-day"></i>
                <p>Tidak ada agenda pada tanggal ini.</p>
            </div>
        `;
        return;
    }

    filtered.forEach(ev => {
        const item = document.createElement('div');
        item.className = 'event-item';
        item.innerHTML = `
            <div class="event-info">
                <h4>${escapeHtml(ev.title)}</h4>
                <div class="event-meta">
                    <span><i class="fa-regular fa-clock"></i> ${ev.time || 'Sepanjang hari'}</span>
                    <span class="event-badge">${escapeHtml(ev.category || 'Umum')}</span>
                </div>
                ${ev.desc ? `<div class="event-desc">${escapeHtml(ev.desc)}</div>` : ''}
            </div>
            <div class="event-actions">
                <button class="btn-action edit" onclick="editEvent('${ev.id}')"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-action delete" onclick="deleteEvent('${ev.id}')"><i class="fa-solid fa-trash"></i></button>
            </div>
        `;
        eventsList.appendChild(item);
    });
}

async function fetchEventsFromSheets() {
    syncStatus.textContent = 'Menyinkronkan dari Google Sheets...';
    try {
        const res = await fetch(SCRIPT_URL);
        const json = await res.json();
        if (json && Array.isArray(json.data)) {
            eventsData = json.data;
            syncStatus.textContent = 'Sinkronisasi Cloud Berhasil';
            renderCalendar();
        } else {
            throw new Error('Format data tidak valid');
        }
    } catch (err) {
        console.warn('Gagal fetch cloud, menggunakan cache lokal:', err);
        syncStatus.textContent = 'Mode Offline (Cache Lokal)';
        const local = localStorage.getItem('jarvis_local_events');
        if (local) {
            eventsData = JSON.parse(local);
            renderCalendar();
        }
    }
}

async function saveToSheets(action, payload) {
    syncStatus.textContent = 'Menyimpan ke Google Sheets...';
    try {
        const res = await fetch(SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, ...payload })
        });
        syncStatus.textContent = 'Berhasil disimpan ke Cloud!';
        setTimeout(fetchEventsFromSheets, 1500);
    } catch (err) {
        console.error('Gagal simpan cloud:', err);
        syncStatus.textContent = 'Gagal simpan ke Cloud';
    }
}

function openEventModal(event = null) {
    document.getElementById('eventId').value = event ? event.id : '';
    document.getElementById('eventTitle').value = event ? event.title : '';
    document.getElementById('eventDate').value = event ? event.date : selectedDateStr;
    document.getElementById('eventTime').value = event ? event.time : '';
    document.getElementById('eventCategory').value = event ? (event.category || 'Penting') : 'Penting';
    document.getElementById('eventDesc').value = event ? event.desc : '';
    document.getElementById('modalTitle').textContent = event ? 'Edit Agenda' : 'Tambah Agenda Baru';
    eventModal.classList.add('active');
}

function closeEventModal() {
    eventModal.classList.remove('active');
}

function handleSaveEvent(e) {
    e.preventDefault();
    const id = document.getElementById('eventId').value || 'EV-' + Date.now();
    const title = document.getElementById('eventTitle').value;
    const date = document.getElementById('eventDate').value;
    const time = document.getElementById('eventTime').value;
    const category = document.getElementById('eventCategory').value;
    const desc = document.getElementById('eventDesc').value;

    const eventObj = { id, title, date, time, category, desc };

    // Update local cache
    const existingIdx = eventsData.findIndex(item => item.id === id);
    if (existingIdx >= 0) {
        eventsData[existingIdx] = eventObj;
    } else {
        eventsData.push(eventObj);
    }
    localStorage.setItem('jarvis_local_events', JSON.stringify(eventsData));

    closeEventModal();
    renderCalendar();

    // Sync to Sheets
    const action = existingIdx >= 0 ? 'update' : 'add';
    saveToSheets(action, eventObj);
}

window.editEvent = function(id) {
    const ev = eventsData.find(item => item.id === id);
    if (ev) openEventModal(ev);
}

window.deleteEvent = function(id) {
    if (confirm('Hapus agenda ini?')) {
        eventsData = eventsData.filter(item => item.id !== id);
        localStorage.setItem('jarvis_local_events', JSON.stringify(eventsData));
        renderCalendar();
        saveToSheets('delete', { id });
    }
}

function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
