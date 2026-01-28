const sessions = [];

const sessionForm = document.getElementById('session-form');
const slotsContainer = document.getElementById('slots');
const addSlotButton = document.getElementById('add-slot');
const sessionList = document.getElementById('session-list');
const formError = document.getElementById('form-error');

const APPROACH_OPTIONS = ['ILS', 'GPS', 'VIS', 'RV'];

const createSlotFields = (index) => {
    const slotWrapper = document.createElement('div');
    slotWrapper.className = 'slot-fields';
    slotWrapper.dataset.index = index;

    slotWrapper.innerHTML = `
        <div class="field-row">
            <label>参与者${index + 1}机场</label>
            <input type="text" name="slot-airport-${index}" placeholder="例如：ZBAA" required>
        </div>
        <div class="field-row">
            <label>参与者${index + 1}进近方式</label>
            <select name="slot-approach-${index}" required>
                ${APPROACH_OPTIONS.map(option => `<option value="${option}">${option}</option>`).join('')}
            </select>
        </div>
        <button type="button" class="text-button remove-slot">移除该参与者需求</button>
    `;

    slotWrapper.querySelector('.remove-slot').addEventListener('click', () => {
        slotWrapper.remove();
        updateSlotLabels();
    });

    return slotWrapper;
};

const updateSlotLabels = () => {
    [...slotsContainer.querySelectorAll('.slot-fields')].forEach((slot, idx) => {
        const labels = slot.querySelectorAll('label');
        if (labels[0]) labels[0].textContent = `参与者${idx + 1}机场`;
        if (labels[1]) labels[1].textContent = `参与者${idx + 1}进近方式`;
    });
};

const addSlot = () => {
    const slotIndex = slotsContainer.children.length;
    slotsContainer.appendChild(createSlotFields(slotIndex));
};

const formatDateTime = (date) => {
    if (!date) return '';
    const options = {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    };
    return new Intl.DateTimeFormat('zh-CN', options).format(date);
};

const getStatus = (session) => {
    const now = new Date();
    if (now >= session.startTime) return '进行中';
    return '待开始';
};

const renderSessions = () => {
    sessionList.innerHTML = '';
    if (!sessions.length) {
        sessionList.innerHTML = '<p class="empty-state">暂时没有 session 通告，请招募者先发布。</p>';
        return;
    }

    sessions
        .sort((a, b) => a.startTime - b.startTime)
        .forEach(session => {
            const card = document.createElement('div');
            card.className = 'session-card';
            card.dataset.id = session.id;

            const openSlots = session.slots.filter(slot => !slot.participant);
            const status = getStatus(session);

            const assignmentsHtml = session.slots.map((slot, index) => {
                const participant = slot.participant
                    ? `<span class="participant-name">已报名：${slot.participant}</span>
                       <button type="button" class="text-button remove-participant" data-slot="${slot.id}">remove me</button>`
                    : '<span class="participant-empty">空缺</span>';
                return `
                    <li>
                        <strong>参与者${index + 1}</strong> · ${slot.airport} · ${slot.approach}
                        ${participant}
                    </li>
                `;
            }).join('');

            const joinOptions = openSlots.map(slot => (
                `<option value="${slot.id}">${slot.airport} · ${slot.approach}</option>`
            )).join('');

            const threadVisible = status === '进行中';
            const messagesHtml = session.messages.map(msg => (
                `<div class="thread-message"><span>${msg.name}</span><p>${msg.text}</p></div>`
            )).join('');

            const feedbackHtml = session.feedback.map(entry => (
                `<div class="feedback-item"><span>${entry.name}</span><p>${entry.text}</p></div>`
            )).join('');

            card.innerHTML = `
                <div class="session-header">
                    <div>
                        <h3>${session.airport}</h3>
                        <p>招募者：${session.recruiter}</p>
                    </div>
                    <span class="status-badge ${status === '进行中' ? 'live' : ''}">${status}</span>
                </div>
                <div class="session-info">
                    <div>
                        <span>开始时间</span>
                        <p>${formatDateTime(session.startTime)}</p>
                    </div>
                    <div>
                        <span>使用跑道</span>
                        <p>${session.runway}</p>
                    </div>
                    <div>
                        <span>使用机场</span>
                        <p>${session.airport}</p>
                    </div>
                </div>
                <div class="assignment-list">
                    <h4>参与者需求</h4>
                    <ul>${assignmentsHtml}</ul>
                </div>
                <div class="join-panel ${openSlots.length ? '' : 'disabled'}">
                    <h4>我要报名</h4>
                    <div class="join-fields">
                        <input type="text" class="join-name" placeholder="你的名字">
                        <select class="join-slot">
                            ${joinOptions || '<option value="">暂无空位</option>'}
                        </select>
                        <button type="button" class="primary-button join-button" ${openSlots.length ? '' : 'disabled'}>参与报名</button>
                    </div>
                    <p class="hint">若需取消，请点击对应条目的 remove me。</p>
                </div>
                <div class="thread ${threadVisible ? '' : 'hidden'}">
                    <h4>Session 帖子（开始后开放）</h4>
                    <div class="thread-assignments">
                        <p><strong>当前参与：</strong>${session.recruiter}（招募者）${session.slots.filter(slot => slot.participant).map(slot => `、${slot.participant}`).join('')}</p>
                    </div>
                    <div class="thread-messages">
                        ${messagesHtml || '<p class="empty-thread">暂无消息。</p>'}
                    </div>
                    <div class="thread-input">
                        <input type="text" class="thread-name" placeholder="你的名字">
                        <input type="text" class="thread-text" placeholder="简短交流或发布安排">
                        <button type="button" class="primary-button thread-send">发送</button>
                    </div>
                    <div class="thread-feedback">
                        <h5>Session 结束反馈</h5>
                        <textarea class="feedback-text" rows="3" placeholder="简短反馈或建议"></textarea>
                        <button type="button" class="secondary-button feedback-send">提交 feedback</button>
                        <div class="feedback-list">
                            ${feedbackHtml || '<p class="empty-thread">暂无反馈。</p>'}
                        </div>
                    </div>
                </div>
            `;

            sessionList.appendChild(card);
        });
};

const addSession = (session) => {
    sessions.push(session);
    renderSessions();
};

const resetForm = () => {
    sessionForm.reset();
    slotsContainer.innerHTML = '';
    addSlot();
    formError.textContent = '';
};

const showFormError = (message) => {
    formError.textContent = message;
};

sessionForm.addEventListener('submit', (event) => {
    event.preventDefault();
    formError.textContent = '';

    const airport = sessionForm.querySelector('#airport').value.trim();
    const recruiter = sessionForm.querySelector('#recruiter').value.trim();
    const startTimeValue = sessionForm.querySelector('#start-time').value;
    const runway = sessionForm.querySelector('#runway').value.trim();
    const slotNodes = [...slotsContainer.querySelectorAll('.slot-fields')];

    if (!airport || !recruiter || !startTimeValue || !runway) {
        showFormError('请完整填写招募信息。');
        return;
    }

    const startTime = new Date(startTimeValue);
    const minStartTime = new Date(Date.now() + 30 * 60 * 1000);
    if (startTime < minStartTime) {
        showFormError('Session 需要提前至少 30 分钟发布。');
        return;
    }

    if (!slotNodes.length) {
        showFormError('请至少添加 1 位参与者需求。');
        return;
    }

    const slots = slotNodes.map((slotNode, index) => {
        const airportValue = slotNode.querySelector(`input[name="slot-airport-${index}"]`).value.trim();
        const approachValue = slotNode.querySelector(`select[name="slot-approach-${index}"]`).value;
        return {
            id: `${Date.now()}-${index}`,
            airport: airportValue,
            approach: approachValue,
            participant: null,
        };
    });

    const session = {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        airport,
        recruiter,
        startTime,
        runway,
        slots,
        messages: [],
        feedback: [],
    };

    addSession(session);
    resetForm();
});

addSlotButton.addEventListener('click', addSlot);

sessionList.addEventListener('click', (event) => {
    const target = event.target;
    const card = target.closest('.session-card');
    if (!card) return;
    const session = sessions.find(item => item.id === card.dataset.id);
    if (!session) return;

    if (target.classList.contains('join-button')) {
        const nameInput = card.querySelector('.join-name');
        const slotSelect = card.querySelector('.join-slot');
        const name = nameInput.value.trim();
        const slotId = slotSelect.value;

        if (!name) {
            alert('请输入你的名字。');
            return;
        }
        const slot = session.slots.find(item => item.id === slotId);
        if (!slot || slot.participant) {
            alert('该名额已被占用。');
            return;
        }
        slot.participant = name;
        nameInput.value = '';
        renderSessions();
    }

    if (target.classList.contains('remove-participant')) {
        const slotId = target.dataset.slot;
        const slot = session.slots.find(item => item.id === slotId);
        if (slot) {
            slot.participant = null;
            renderSessions();
        }
    }

    if (target.classList.contains('thread-send')) {
        const nameInput = card.querySelector('.thread-name');
        const textInput = card.querySelector('.thread-text');
        const name = nameInput.value.trim();
        const text = textInput.value.trim();
        if (!name || !text) {
            alert('请填写名字与消息内容。');
            return;
        }
        session.messages.push({ name, text });
        nameInput.value = '';
        textInput.value = '';
        renderSessions();
    }

    if (target.classList.contains('feedback-send')) {
        const nameInput = card.querySelector('.thread-name');
        const feedbackInput = card.querySelector('.feedback-text');
        const name = nameInput.value.trim();
        const text = feedbackInput.value.trim();
        if (!name || !text) {
            alert('请填写名字与反馈内容。');
            return;
        }
        session.feedback.push({ name, text });
        feedbackInput.value = '';
        renderSessions();
    }
});

addSlot();
renderSessions();

setInterval(renderSessions, 30000);
