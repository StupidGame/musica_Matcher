import { useState } from 'react';

const SUGGESTED_TAGS = [
    'J-Pop', 'Rock', 'Hip-Hop', 'R&B', 'Electronic',
    'Jazz', 'Classical', 'Anime', 'K-Pop', 'Lo-fi',
];

export default function SearchScreen({ onSearch }) {
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!query.trim() || loading) return;
        setLoading(true);
        try {
            await onSearch(query.trim());
        } finally {
            setLoading(false);
        }
    };

    const handleTagClick = async (tag) => {
        setQuery(tag);
        setLoading(true);
        try {
            await onSearch(tag);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="screen search-screen" id="search-screen">
            <div className="search-hero">
                <h1>あなたの好みを<br />見つけよう</h1>
                <p>キーワードを入力して、スワイプで音楽を探索</p>
            </div>

            <form className="search-form" onSubmit={handleSubmit}>
                <div className="search-input-wrapper">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8" />
                        <path d="m21 21-4.35-4.35" />
                    </svg>
                    <input
                        id="search-input"
                        className="search-input"
                        type="text"
                        placeholder="アーティスト、ジャンル、気分..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        autoComplete="off"
                    />
                </div>
                <button
                    id="search-btn"
                    className="search-btn"
                    type="submit"
                    disabled={!query.trim() || loading}
                >
                    {loading ? '検索中...' : '楽曲を探す'}
                </button>
            </form>

            <div className="search-tags">
                {SUGGESTED_TAGS.map(tag => (
                    <button
                        key={tag}
                        className="search-tag"
                        type="button"
                        onClick={() => handleTagClick(tag)}
                    >
                        {tag}
                    </button>
                ))}
            </div>
        </div>
    );
}
