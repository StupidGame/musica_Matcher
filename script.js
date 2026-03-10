const DB_MOCK = [
    { title: "Neon Grids", artist: "Cyber Weaver", cover: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=800&auto=format&fit=crop", tags: ["Cyberpunk", "Synthwave"] },
    { title: "Quantum Jazz", artist: "The Qubits", cover: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?q=80&w=800&auto=format&fit=crop", tags: ["Jazz", "Lo-Fi"] },
    { title: "Void Echoes", artist: "Null Pointer", cover: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?q=80&w=800&auto=format&fit=crop", tags: ["Ambient", "Electronic"] },
    { title: "Data Stream", artist: "Hexadecimal", cover: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=800&auto=format&fit=crop", tags: ["Techno", "Fast"] },
    { title: "Holograph", artist: "Mirage 88", cover: "https://images.unsplash.com/photo-1614149162883-504ce4d13909?q=80&w=800&auto=format&fit=crop", tags: ["Retro", "Pop"] },
];

const container = document.getElementById('cardContainer');
const feedback = document.getElementById('actionFeedback');
const createListBtn = document.getElementById('createListBtn');
const searchBtn = document.getElementById('searchBtn');
const searchInput = document.getElementById('searchInput');

let domCards = [];
let likedSongs = [];

function generateCards() {
    container.innerHTML = '';
    domCards = [];
    const songs = [...DB_MOCK].reverse();
    
    songs.forEach((song, i) => {
        const card = document.createElement('div');
        card.className = 'song-card';
        card.dataset.title = song.title;
        card.dataset.artist = song.artist;
        
        card.innerHTML = `
            <div class="card-cover" style="background-image: url('${song.cover}')"></div>
            <div class="card-info">
                <div class="song-title">${song.title}</div>
                <div class="song-artist">${song.artist}</div>
                <div class="card-tags">
                    ${song.tags.map(t => `<span>${t}</span>`).join('')}
                </div>
            </div>
        `;
        
        container.appendChild(card);
        domCards.push(card);
        initDragEvents(card);
    });
}

function updateCardTransforms() {
    const activeCards = domCards.filter(c => !c.classList.contains('swiped'));
    activeCards.reverse().forEach((card, index) => {
        card.style.zIndex = activeCards.length - index;
        const scale = 1 - index * 0.05;
        const y = index * 20;
        card.style.transform = `scale(${scale}) translateY(${y}px)`;
        card.dataset.scale = scale;
        card.dataset.y = y;
    });

    if(likedSongs.length > 0) {
        createListBtn.classList.remove('hidden');
    }
}

function initDragEvents(card) {
    let isDragging = false;
    let startX = 0;
    const SWIPE_TRESHOLD = 120;

    card.addEventListener('pointerdown', e => {
        const activeCards = domCards.filter(c => !c.classList.contains('swiped'));
        if (card !== activeCards[0]) return;
        
        isDragging = true;
        startX = e.clientX;
        card.style.transition = 'none';
        card.setPointerCapture(e.pointerId);
    });

    card.addEventListener('pointermove', e => {
        if (!isDragging) return;
        const currentX = e.clientX - startX;
        const rotate = currentX * 0.05;
        const scale = card.dataset.scale || 1;
        const y = card.dataset.y || 0;
        card.style.transform = `translate(${currentX}px, ${y}px) rotate(${rotate}deg) scale(${scale})`;
    });

    card.addEventListener('pointerup', e => {
        if (!isDragging) return;
        isDragging = false;
        card.style.transition = 'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        
        const currentX = e.clientX - startX;
        
        if (Math.abs(currentX) > SWIPE_TRESHOLD) {
            const isLeftSwipe = currentX < 0; 
            const direction = isLeftSwipe ? -window.innerWidth : window.innerWidth;
            
            card.style.transform = `translate(${direction}px, 0px) rotate(${currentX * 0.1}deg)`;
            card.classList.add('swiped');
            
            feedback.textContent = isLeftSwipe ? '♥ FAVORITE' : '✕ PASS';
            feedback.style.color = isLeftSwipe ? 'var(--primary)' : 'var(--secondary)';
            feedback.style.opacity = 1;
            feedback.style.transform = 'translate(-50%, -50%) scale(1.2)';
            
            if(isLeftSwipe) {
                likedSongs.push(`${card.dataset.title} - ${card.dataset.artist}`);
            }

            setTimeout(() => {
                feedback.style.opacity = 0;
                feedback.style.transform = 'translate(-50%, -50%) scale(0.8)';
                card.remove();
                updateCardTransforms();
                
                if(domCards.filter(c => !c.classList.contains('swiped')).length === 0) {
                    generateCards();
                    updateCardTransforms();
                }
            }, 300);
        } else {
            const scale = card.dataset.scale || 1;
            const y = card.dataset.y || 0;
            card.style.transform = `scale(${scale}) translateY(${y}px)`;
        }
    });
}

searchBtn.addEventListener('click', () => {
    generateCards();
    updateCardTransforms();
});

const listModal = document.getElementById('listModal');
const playlistPreview = document.getElementById('playlistPreview');

createListBtn.addEventListener('click', () => {
    playlistPreview.innerHTML = likedSongs.map(song => `<div>🎵 ${song}</div>`).join('');
    // Mock user list matching
    for(let i=1; i<=5; i++) {
        playlistPreview.innerHTML += `<div>🎵 Generated Track 0${i}</div>`;
    }
    listModal.classList.add('active');
});

document.getElementById('closeModal').addEventListener('click', () => {
    listModal.classList.remove('active');
});

generateCards();
updateCardTransforms();
