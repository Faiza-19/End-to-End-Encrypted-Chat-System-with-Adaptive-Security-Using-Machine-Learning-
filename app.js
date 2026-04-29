let ws;
let username = null;

function setUsername(){
    username = document.getElementById("username").value.trim();

    if(!username){
        alert("Enter username");
        return;
    }

    console.log("Username set:", username);

    // 🔥 Hide login & show chat
    document.getElementById("auth").style.display = "none";
    document.getElementById("chatUI").style.display = "block";
// 🔥 Show logged-in username
document.getElementById("header").style.display = "block";
document.getElementById("currentUser").innerText = username;
    start();
}

function start(){
    ws = new WebSocket("ws://localhost:9000");

    ws.onopen = () => {
        ws.send(JSON.stringify({type:"register", username}));
    };

    ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);

        if(msg.type === "login_success"){
            console.log("Logged in successfully");
        }

        if(msg.type === "msg"){
            const decrypted = CryptoJS.AES.decrypt(msg.encryptedMsg, msg.encryptedKey)
                .toString(CryptoJS.enc.Utf8);
            add(msg.from, decrypted, false);
        }

        if(msg.type === "risk") update(msg.level);
        if(msg.type === "blocked") banner("TEMP BLOCK");

        if(msg.type === "banned"){
            banner("PERMANENT BAN");
            ws.close();
        }

        if(msg.type === "error"){
            alert(msg.msg);
        }
    };

    // 🔥 Focus cursor after load
    setTimeout(() => {
        document.getElementById("text").focus();
    }, 500);
}

function send(){
    const to = document.getElementById("to").value.trim();
    const text = document.getElementById("text").value.trim();

    if(!to || !text){
        alert("Enter receiver and message");
        return;
    }

    console.log("Sending from:", username);

    const aesKey = CryptoJS.lib.WordArray.random(16).toString();
    const encryptedMsg = CryptoJS.AES.encrypt(text, aesKey).toString();

    ws.send(JSON.stringify({
        type:"msg",
        from:username,
        to,
        encryptedMsg,
        encryptedKey:aesKey
    }));

    add("Me", text, true);

    document.getElementById("text").value = "";
    document.getElementById("text").focus();
}

function add(u,t,o){
    const d = document.createElement("div");
    d.className = "msg " + (o ? "out" : "in");
    d.innerText = u + ": " + t;
    document.getElementById("chat").appendChild(d);
}

function banner(t){
    const b = document.getElementById("banner");
    b.innerText = t;
    b.style.display = "block";
    setTimeout(() => b.style.display = "none", 3000);
}

function update(l){
    const bar = document.getElementById("bar");
    let w = "10%";

    if(l === "LOW") w = "40%";
    if(l === "MEDIUM") w = "70%";
    if(l === "HIGH") w = "100%";

    bar.style.width = w;
}

// 🔥 FIX ENTER KEY (after page loads)
window.onload = () => {
    document.getElementById("text").addEventListener("keydown", function(e){
        if(e.key === "Enter"){
            e.preventDefault();
            send();
        }
    });
};