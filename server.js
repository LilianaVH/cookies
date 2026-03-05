const express = require('express');
const crypto = require('crypto');
const cookieParser = require('cookie-parser');
const app = express();
const port = 3000;

const users = [];
const sessions = {};

const isValidPassword = function (password) {
    //longitud mínima de 10 caracteres
    if (password.length < 10) {
        return false;
    }
    //Contener al menos 1 mayúscula
    if (!/[A-Z]/.test(password)) {
        return false;
    }
    //Contener al menos 1 minúscula
    if (!/[a-z]/.test(password)) {
        return false;
    }
    //Contener al menos 1 número
    if (!/[0-9]/.test(password)) {
        return false;
    }
    //Contener al menos 1 caracter especial
    if (!/[^A-Za-z0-9]/.test(password)) {
        return false;
    }
    //Que un caracter no se repita más de 3 veces consecutivas
    if (/(.)\1{2,}/.test(password)) {
        return false;
    }
    return true;
};

const createSession = function (req, res) {
    const userAgent = req.get('User-Agent');
    const sessionId = crypto.randomBytes(16).toString('base64url');
    sessions[sessionId] = { userAgent };
    res.cookie('sessionId', sessionId);
    return sessionId;
};

const getSessionId = function (req, res) {
    return req.cookies['sessionId'] || createSession(req, res);
};

const getSessionData = function (req, res) {
    let sessionId = req.cookies['sessionId'] || undefined;
    if (!sessionId) {
        sessionId = createSession(req, res);
    }
    let sessionData = sessions[sessionId] || undefined;
    if (!sessionData) {
        sessionId = createSession(req, res);
        sessionData = sessions[sessionId];
    }
    return sessionData;
};

const sessionMiddleware = function (req, res, next) {
    const sessionData = getSessionData(req, res);
    if (!sessionData || !sessionData.username) {
        res.redirect(302, '/login');
        return;
    }
    req.userData = sessionData;
    next();
};

const sessionHijackCheckMiddleware = function (req, res, next) {
    const sessionData = getSessionData(req, res);
    const requestUserAgent = req.get('User-Agent');
    const sessionUserAgent = sessionData.userAgent || undefined;
    if (requestUserAgent != sessionUserAgent) {
        const sessionId = getSessionId(req, res);
        delete sessions[sessionId];
        console.log('SESIÓN SECUESTRADA, detectado por User-Agent.');
        createSession(req, res);
    }
    next();
}

app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
    res.send('Hola mundo');
});
app.post('/login', (req, res) => {
    console.log(req.body);
    let { username, password } = req.body;

    if (username.trim() == "" || password == "") {
        res.send('Datos de acceso incorrectos.');
        return;
    }
    username = username.toLowerCase();
    const user = users.find(u => u.username == username);
    if (!user) {
        res.send('Datos de acceso incorrectos.');
        return;
    }

    if (user.password != password) {
        res.send('Datos de acceso incorrectos.');
        return;
    }

    const sessionId = createSession(req, res);
    sessions[sessionId]['username'] = username;
    res.redirect(302, '/home');
});
app.use('/login', express.static('static/html/login.html'));
app.get('/home', sessionHijackCheckMiddleware, sessionMiddleware, (req, res) => {
    res.send(`Hola ${req.userData.username}`);
});

app.post('/signup', (req, res) => {
    let { username, password, password2 } = req.body;

    if (password !== password2) {
        res.send('Las contraseñas no coinciden');
        return;
    }
    if (!isValidPassword(password)) {
        res.send('La contraseña no cumple con características de seguridad');
        return;
    }
    username = username.toLowerCase();
    const user = users.find(u => u.username == username);
    if (user) {
        res.send('nombre del usuario ya está en uso.');
        return;
    }

    users.push({ username, password });
    res.redirect('/login');
});
app.use('/signup', express.static('static/html/signup.html'));

app.listen(port, () => {
    console.log(`Listening on http://127.0.0.1:${port}`);
});

//npm init -y
//npm install express
// npm install -D nodemon
// npm run dev