// Serverless function for Netlify to fetch movie metadata
const fetch = require('node-fetch');

const CINEMETA_URL = 'https://v3-cinemeta.strem.io';

// Get featured movies from Cinemeta
async function getFeaturedMovies() {
    try {
        const response = await fetch(`${CINEMETA_URL}/catalog/movie/top.json`);
        const data = await response.json();
        return data.metas || [];
    } catch (err) {
        console.error('Failed to fetch featured movies:', err);
        return [];
    }
}

// Get movie details
async function getMovieDetails(imdbId) {
    try {
        const response = await fetch(`${CINEMETA_URL}/meta/movie/${imdbId}.json`);
        const data = await response.json();
        return data.meta || null;
    } catch (err) {
        console.error('Failed to fetch movie details:', err);
        return null;
    }
}

// Netlify function handler
exports.handler = async (event, context) => {
    const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Content-Type': 'application/json'
    };

    // Handle CORS preflight
    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 200, headers, body: '' };
    }

    const path = event.path.replace('/.netlify/functions/movies', '');

    try {
        if (path === '/featured') {
            // Get top 20 featured movies
            const movies = await getFeaturedMovies();
            const featured = movies.slice(0, 20);
            
            return {
                statusCode: 200,
                headers,
                body: JSON.stringify({ movies: featured })
            };
        } else if (path.startsWith('/details/')) {
            // Get specific movie details
            const imdbId = path.replace('/details/', '');
            const movie = await getMovieDetails(imdbId);
            
            return {
                statusCode: 200,
                headers,
                body: JSON.stringify({ movie })
            };
        } else {
            return {
                statusCode: 404,
                headers,
                body: JSON.stringify({ error: 'Not found' })
            };
        }
    } catch (err) {
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ error: err.message })
        };
    }
};

