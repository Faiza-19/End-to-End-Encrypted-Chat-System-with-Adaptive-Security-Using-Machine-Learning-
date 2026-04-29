const WebSocket = require('ws');
const { MongoClient } = require('mongodb');

const wss = new WebSocket.Server({ port: 9000 });
console.log("Server running ws://localhost:9000");

const clients = {};
const stats = {};
const strikes = {};
const blocked = {};

const mongo = new MongoClient("mongodb://localhost:27017");
let db;

// ✅ START SERVER ONLY AFTER DB CONNECTS
async function startServer(){
    await mongo.connect();
    db = mongo.db("securechat");
    console.log("Mongo Connected");

    wss.on('connection', ws=>{
        let username = null;

        ws.on('message', async data=>{
            const msg = JSON.parse(data);

            // ✅ REGISTER
            if(msg.type === "register"){
                username = msg.username;
                console.log("LOGIN:", username);

                const banned = await db.collection("banned").findOne({ user: username });

                if(banned){
                    ws.send(JSON.stringify({type:"banned"}));
                    ws.close();
                    return;
                }

                clients[username] = ws;
                return;
            }

            // ✅ MESSAGE HANDLING
            if(msg.type === "msg"){

                const now = Date.now();

                // 🔥 USE USERNAME (NOT msg.from)
                if(!stats[username]){
                    stats[username] = {times:[], unique:new Set(), count:0};
                }

                const s = stats[username];

                s.times = s.times.filter(t => now - t < 10000);
                s.times.push(now);
                s.count = s.times.length;
                s.unique.add(msg.to);

                // 🔥 DEBUG
                console.log("INSERTING:", username);

                // ✅ ALWAYS INSERT (NO if(db))
                await db.collection("behavior").insertOne({
                    user: username,
                    msgRate: s.count,
                    contactCount: s.unique.size,
                    time: new Date()
                });

                // 🔴 BLOCK CHECK
                if(blocked[username] && Date.now() < blocked[username]){
                    ws.send(JSON.stringify({type:"blocked"}));
                    return;
                }

                const risk = level(calc(username));

                ws.send(JSON.stringify({type:"risk", level: risk}));

                // 🔥 HIGH LOGIC
                if(risk === "HIGH"){
                    strikes[username] = (strikes[username] || 0) + 1;
                    blocked[username] = Date.now() + 30000;

                    // 🔥 PERMANENT BAN
                    if(strikes[username] >= 3){

                        await db.collection("banned").insertOne({
                            user: username,
                            time: new Date()
                        });

                        ws.send(JSON.stringify({type:"banned"}));
                        delete clients[username];
                        return;
                    }

                    ws.send(JSON.stringify({type:"blocked"}));
                    return;
                }

                // ✅ SEND MESSAGE
                if(clients[msg.to]){
                    clients[msg.to].send(JSON.stringify(msg));
                }
            }
        });

        ws.on('close', ()=>{
            delete clients[username];
        });
    });
}

// 🔥 START
startServer();

// ===== HELPERS =====

function calc(user){
    const s = stats[user];
    if(!s) return 0;

    let score = 0;
    if(s.count > 10) score += 2;
    if(s.count > 20) score += 3;
    if(s.unique.size > 3) score += 2;

    return score;
}

function level(score){
    if(score >= 5) return "HIGH";
    if(score >= 3) return "MEDIUM";
    if(score >= 1) return "LOW";
    return "NORMAL";
}