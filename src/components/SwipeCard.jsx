import { useRef, useState, useCallback, useEffect } from 'react';

const SWIPE_THRESHOLD = 80;
const ROTATION_FACTOR = 0.12;

export default function SwipeCard({ song, onSwipe, style, className = '' }) {
    const cardRef = useRef(null);
    const audioRef = useRef(null);
    const [drag, setDrag] = useState({ active: false, startX: 0, startY: 0, x: 0, y: 0 });
    const [exiting, setExiting] = useState(null);
    const [playing, setPlaying] = useState(false);
    const [progress, setProgress] = useState(0);

    const direction = drag.x < -30 ? 'left' : drag.x > 30 ? 'right' : null;

    // オーディオの初期化 & クリーンアップ
    useEffect(() => {
        if (song.previewUrl && className.includes('card-front')) {
            const audio = new Audio(song.previewUrl);
            audio.volume = 0.7;
            audioRef.current = audio;

            const onTimeUpdate = () => {
                if (audio.duration) {
                    setProgress(audio.currentTime / audio.duration);
                }
            };
            const onEnded = () => {
                setPlaying(false);
                setProgress(0);
            };

            audio.addEventListener('timeupdate', onTimeUpdate);
            audio.addEventListener('ended', onEnded);

            return () => {
                audio.pause();
                audio.removeEventListener('timeupdate', onTimeUpdate);
                audio.removeEventListener('ended', onEnded);
                audioRef.current = null;
                setPlaying(false);
                setProgress(0);
            };
        }
    }, [song.previewUrl, className]);

    // カードが退出するとき音声を止める
    useEffect(() => {
        if (exiting && audioRef.current) {
            audioRef.current.pause();
            setPlaying(false);
        }
    }, [exiting]);

    const togglePlay = useCallback((e) => {
        e.stopPropagation();
        e.preventDefault();
        const audio = audioRef.current;
        if (!audio) return;

        if (playing) {
            audio.pause();
            setPlaying(false);
        } else {
            audio.play().catch(() => { });
            setPlaying(true);
        }
    }, [playing]);

    const handlePointerDown = useCallback((e) => {
        if (exiting) return;
        // 再生ボタンのクリック時はドラッグを開始しない
        if (e.target.closest('.card-preview-btn')) return;
        e.preventDefault();
        const el = cardRef.current;
        if (el) el.setPointerCapture(e.pointerId);
        setDrag({ active: true, startX: e.clientX, startY: e.clientY, x: 0, y: 0 });
    }, [exiting]);

    const handlePointerMove = useCallback((e) => {
        if (!drag.active || exiting) return;
        const x = e.clientX - drag.startX;
        const y = e.clientY - drag.startY;
        setDrag(prev => ({ ...prev, x, y }));
    }, [drag.active, drag.startX, drag.startY, exiting]);

    const handlePointerUp = useCallback(() => {
        if (!drag.active || exiting) return;

        if (Math.abs(drag.x) > SWIPE_THRESHOLD) {
            const dir = drag.x < 0 ? 'left' : 'right';
            setExiting(dir);
            setTimeout(() => {
                onSwipe(dir);
            }, 350);
        }

        setDrag({ active: false, startX: 0, startY: 0, x: 0, y: 0 });
    }, [drag.active, drag.x, exiting, onSwipe]);

    // Keyboard support
    useEffect(() => {
        if (className.includes('card-front')) {
            const handleKey = (e) => {
                if (e.key === 'ArrowLeft') {
                    setExiting('left');
                    setTimeout(() => onSwipe('left'), 350);
                } else if (e.key === 'ArrowRight') {
                    setExiting('right');
                    setTimeout(() => onSwipe('right'), 350);
                }
            };
            window.addEventListener('keydown', handleKey);
            return () => window.removeEventListener('keydown', handleKey);
        }
    }, [className, onSwipe]);

    const cardStyle = drag.active
        ? {
            transform: `translateX(${drag.x}px) translateY(${drag.y * 0.3}px) rotate(${drag.x * ROTATION_FACTOR}deg)`,
            transition: 'none',
            ...style,
        }
        : style;

    const exitClass = exiting === 'left' ? 'exiting-left' : exiting === 'right' ? 'exiting-right' : '';

    const likedOpacity = direction === 'left' ? Math.min(Math.abs(drag.x) / SWIPE_THRESHOLD, 1) : 0;
    const nopedOpacity = direction === 'right' ? Math.min(Math.abs(drag.x) / SWIPE_THRESHOLD, 1) : 0;

    // プログレスリングのSVG計算
    const ringRadius = 22;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringOffset = ringCircumference * (1 - progress);

    return (
        <div
            ref={cardRef}
            className={`swipe-card ${className} ${exitClass}`}
            style={cardStyle}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
        >
            {/* Artwork */}
            <div className="card-artwork">
                {song.artworkUrl ? (
                    <img src={song.artworkUrl} alt={song.title} draggable={false} />
                ) : (
                    <div className="card-artwork-fallback" />
                )}
            </div>

            {/* Gradient overlay */}
            <div className="card-overlay" />

            {/* Stamps */}
            <div
                className={`card-stamp stamp-like ${likedOpacity > 0.3 ? 'stamp-visible' : ''}`}
                style={{ opacity: likedOpacity }}
            >
                LIKE
            </div>
            <div
                className={`card-stamp stamp-nope ${nopedOpacity > 0.3 ? 'stamp-visible' : ''}`}
                style={{ opacity: nopedOpacity }}
            >
                NOPE
            </div>

            {/* Preview Play Button */}
            {song.previewUrl && className.includes('card-front') && (
                <button
                    className={`card-preview-btn ${playing ? 'is-playing' : ''}`}
                    onClick={togglePlay}
                    onPointerDown={(e) => e.stopPropagation()}
                    title={playing ? '一時停止' : '試聴する'}
                >
                    <svg className="card-preview-ring" width="52" height="52" viewBox="0 0 52 52">
                        <circle
                            cx="26" cy="26" r={ringRadius}
                            fill="none"
                            stroke="rgba(255,255,255,0.2)"
                            strokeWidth="3"
                        />
                        {playing && (
                            <circle
                                cx="26" cy="26" r={ringRadius}
                                fill="none"
                                stroke="var(--color-accent-pink)"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeDasharray={ringCircumference}
                                strokeDashoffset={ringOffset}
                                transform="rotate(-90 26 26)"
                                style={{ transition: 'stroke-dashoffset 0.3s linear' }}
                            />
                        )}
                    </svg>
                    <span className="card-preview-icon">
                        {playing ? (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                                <rect x="6" y="4" width="4" height="16" rx="1" />
                                <rect x="14" y="4" width="4" height="16" rx="1" />
                            </svg>
                        ) : (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                                <path d="M8 5v14l11-7z" />
                            </svg>
                        )}
                    </span>
                </button>
            )}

            {/* Content */}
            <div className="card-content">
                <div className="card-title">{song.title}</div>
                <div className="card-artist">{song.artist}</div>
                {song.album && <div className="card-album">{song.album}</div>}
                {song.genre && <div className="card-genre">{song.genre}</div>}
            </div>
        </div>
    );
}
