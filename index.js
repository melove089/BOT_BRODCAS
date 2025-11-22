const express = require('express');
const app = express();

app.listen(3000, () => console.log('Server started on port 3000'));

app.use('/ping', (req, res) => {
  res.send(new Date());
});
require('events').EventEmitter.defaultMaxListeners = 400;

const Discord = require('discord.js');
const client = new Discord.Client();
const moment = require('moment');
const fs = require('fs');

const prefix = "-"
const ownerId = process.env.OWNER_ID || ""

const whitelistFile = './whitelist.json';
let whitelist = {};

if (fs.existsSync(whitelistFile)) {
  whitelist = JSON.parse(fs.readFileSync(whitelistFile, 'utf8'));
} else {
  fs.writeFileSync(whitelistFile, JSON.stringify({}), 'utf8');
}

function saveWhitelist() {
  fs.writeFileSync(whitelistFile, JSON.stringify(whitelist, null, 2), 'utf8');
}

client.on('ready', async () => {
  console.log('im online')
  console.log(`My Name : ${client.user.tag}`)
  console.log(`My Id : ${client.user.id}`)
  console.log(`My Prefix : ${prefix}`)
  
  client.guilds.forEach(guild => {
    if (!whitelist[guild.id]) {
      whitelist[guild.id] = {
        name: guild.name,
        added: new Date().toISOString()
      };
      console.log(`Added ${guild.name} to whitelist automatically`);
    }
  });
  saveWhitelist();
});

client.on('guildCreate', async (guild) => {
  const isWhitelisted = whitelist[guild.id];
  
  if (!isWhitelisted) {
    console.log(`Attempted to join non-whitelisted server: ${guild.name} (${guild.id})`);
    
    try {
      const owner = await guild.members.fetch(guild.ownerID);
      if (owner) {
        await owner.send(`**عذراً!**\nهذا البوت محمي ولا يمكن إضافته لسيرفرات جديدة بدون إذن من المطور.\n**Server:** ${guild.name}\n**ID:** ${guild.id}`);
      }
    } catch (e) {
      console.log('Could not DM server owner');
    }
    
    await guild.leave();
    console.log(`Left server: ${guild.name}`);
  } else {
    console.log(`Joined whitelisted server: ${guild.name}`);
  }
});

async function sendBroadcastFast(members, content, isEmbed = false, message = null) {
  const BATCH_SIZE = 50;
  const memberArray = members.array();
  let successCount = 0;

  for (let i = 0; i < memberArray.length; i += BATCH_SIZE) {
    const batch = memberArray.slice(i, i + BATCH_SIZE);
    const promises = batch.map(async (member) => {
      try {
        if (member.user.bot) return;
        if (isEmbed) {
          await member.send(content);
        } else {
          await member.send(content);
        }
        successCount++;
      } catch (error) {
        console.log(`Failed to send to ${member.user.tag}`);
      }
    });
    await Promise.all(promises);
  }
  return successCount;
}

client.on("message", async message => {
  if (message.content.startsWith(prefix + "help")) {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    let MessageEmbed = new Discord.RichEmbed()
      .setTitle(`${message.guild.name} قائمة الأوامر`)
      .setColor("RANDOM")
      .setFooter(`${message.author.tag}`, `${message.author.avatarURL}`)
      .setTimestamp()
      .setDescription(`
**الأوامر المتاحة:**
**${prefix}bc** - برودكاست لجميع الأعضاء (سريع جداً)
**${prefix}ebc** - برودكاست مضمن لجميع الأعضاء
**${prefix}online-bc** - برودكاست للأعضاء المتصلين فقط
**${prefix}رابط** - رابط دعوة البوت
**${prefix}لوكس** - معلومات حسابك في ديسكورد
**${prefix}مستخدمين** - عدد مستخدمي ديسكورد
**${prefix}serverall** - عدد السيرفرات
**${prefix}avatar** - صورتك الشخصية
**${prefix}shuffleboard** - ترتيب الأعضاء عشوائياً
**${prefix}ping** - سرعة البوت
**${prefix}give source @user** - إرسال السورس لشخص
**${prefix}whitelist-add [ID]** - إضافة سيرفر للقائمة المسموحة (للمطور فقط)
**${prefix}whitelist-remove [ID]** - إزالة سيرفر من القائمة (للمطور فقط)
**${prefix}whitelist-list** - عرض السيرفرات المسموحة (للمطور فقط)
      `)
    message.channel.sendEmbed(MessageEmbed);
  }
});

client.on('message', async message => {
  if (message.content.startsWith(prefix + "whitelist-add")) {
    if (message.author.id !== ownerId) return message.channel.send('**هذا الأمر للمطور فقط!**'), message.react("🚫");
    
    const args = message.content.split(' ').slice(1);
    if (!args[0]) return message.reply('**اكتب ID السيرفر الذي تريد إضافته**');
    
    const guildId = args[0];
    whitelist[guildId] = {
      name: 'Manual Add',
      added: new Date().toISOString()
    };
    saveWhitelist();
    message.channel.send(`**تم إضافة السيرفر ${guildId} إلى القائمة المسموحة ✅**`);
  }
});

client.on('message', async message => {
  if (message.content.startsWith(prefix + "whitelist-remove")) {
    if (message.author.id !== ownerId) return message.channel.send('**هذا الأمر للمطور فقط!**'), message.react("🚫");
    
    const args = message.content.split(' ').slice(1);
    if (!args[0]) return message.reply('**اكتب ID السيرفر الذي تريد إزالته**');
    
    const guildId = args[0];
    delete whitelist[guildId];
    saveWhitelist();
    message.channel.send(`**تم إزالة السيرفر ${guildId} من القائمة المسموحة ✅**`);
  }
});

client.on('message', async message => {
  if (message.content.startsWith(prefix + "whitelist-list")) {
    if (message.author.id !== ownerId) return message.channel.send('**هذا الأمر للمطور فقط!**'), message.react("🚫");
    
    const guildIds = Object.keys(whitelist);
    
    if (guildIds.length === 0) {
      return message.channel.send('**لا توجد سيرفرات في القائمة المسموحة**');
    }
    
    let list = '**السيرفرات المسموحة:**\n\n';
    guildIds.forEach(guildId => {
      const guild = client.guilds.get(guildId);
      const guildName = guild ? guild.name : whitelist[guildId].name;
      list += `• ${guildName} (${guildId})\n`;
    });
    
    message.channel.send(list);
  }
});

client.on('message', message => {
  if (message.content.startsWith(prefix + "ping")) {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    let MessageEmbed = new Discord.RichEmbed()
      .setTitle(`سرعة البوت`)
      .setColor("RANDOM")
      .setFooter(`${message.author.tag}`, `${message.author.avatarURL}`)
      .setTimestamp()
      .setDescription(`**سرعة الاتصال : ${client.ping.toFixed(0)}ms** \n **اسم السيرفر : ${message.guild.name}**`)
    message.channel.send(MessageEmbed);
  }
});

client.on('message', message => {
  if (message.content.startsWith(prefix + "رابط")) {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    let MessageEmbed = new Discord.RichEmbed()
      .setTitle(`رابط البوت`)
      .setColor("RANDOM")
      .setFooter(`${message.author.tag}`, `${message.author.avatarURL}`)
      .setTimestamp()
      .setDescription(`**[اضغط هنا لإضافة البوت](https://discord.com/api/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot)**`)
    message.channel.send(MessageEmbed);
  }
});

client.on('message', message => {
  if (message.content.startsWith(prefix + "لوكس")) {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    let MessageEmbed = new Discord.RichEmbed()
      .setTitle(`معلومات حسابك في ديسكورد`)
      .setColor("RANDOM")
      .setThumbnail(message.author.avatarURL)
      .setFooter(`${message.author.tag}`, `${message.author.avatarURL}`)
      .setTimestamp()
      .addField('**الاسم:**', `${message.author.username}`, true)
      .addField('**التاغ:**', `${message.author.discriminator}`, true)
      .addField('**الأيدي:**', `${message.author.id}`, true)
      .addField('**تاريخ إنشاء الحساب:**', `${moment(message.author.createdAt).format('YYYY/M/D')}`, true)
      .addField('**البوت:**', `${message.author.bot}`, true)
    message.channel.send(MessageEmbed);
  }
});

client.on('message', message => {
  if (message.content.startsWith(prefix + "مستخدمين")) {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    let MessageEmbed = new Discord.RichEmbed()
      .setTitle(`عدد مستخدمي ديسكورد`)
      .setColor("RANDOM")
      .setFooter(`${message.author.tag}`, `${message.author.avatarURL}`)
      .setTimestamp()
      .setDescription(`**عدد المستخدمين : ${client.users.size}**`)
    message.channel.send(MessageEmbed);
  }
});

client.on('message', message => {
  if (message.content.startsWith(prefix + "serverall")) {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    let MessageEmbed = new Discord.RichEmbed()
      .setTitle(`عدد السيرفرات`)
      .setColor("RANDOM")
      .setFooter(`${message.author.tag}`, `${message.author.avatarURL}`)
      .setTimestamp()
      .setDescription(`**عدد السيرفرات : ${client.guilds.size}**`)
    message.channel.send(MessageEmbed);
  }
});

client.on('message', message => {
  if (message.content.startsWith(prefix + "avatar")) {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    let MessageEmbed = new Discord.RichEmbed()
      .setTitle(`صورتك الشخصية`)
      .setColor("RANDOM")
      .setImage(message.author.avatarURL)
      .setFooter(`${message.author.tag}`, `${message.author.avatarURL}`)
      .setTimestamp()
    message.channel.send(MessageEmbed);
  }
});

client.on('message', async message => {
  if (message.content.startsWith(prefix + "shuffleboard")) {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    
    let members = message.guild.members.filter(m => !m.user.bot && m.voiceChannel);
    let shuffled = members.array().sort(() => Math.random() - 0.5);
    
    let list = shuffled.slice(0, 10).map((m, i) => `${i + 1}. ${m.user.tag}`).join('\n');
    
    let MessageEmbed = new Discord.RichEmbed()
      .setTitle(`ترتيب الأعضاء عشوائياً`)
      .setColor("RANDOM")
      .setFooter(`${message.author.tag}`, `${message.author.avatarURL}`)
      .setTimestamp()
      .setDescription(list || 'لا يوجد أعضاء في الغرف الصوتية')
    message.channel.send(MessageEmbed);
  }
});


client.on("message", async message => {
  var command = message.content.split(" ")[0];
  command = command.slice(prefix.length);
  if (!message.channel.guild) return;
  var args = message.content
    .split(" ")
    .slice(1)
    .join(" ");
  if (command == "bc") {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    if (!args) {
      return message.reply("**اكتب الرسالة التي تريد إرسالها**");
    }
    message.channel
      .send(
        `**هل تريد إرسال : \`${args}\` لجميع الأعضاء؟**\n**عدد الأعضاء: ${message.guild.memberCount}**`
      )
      .then(m => {
        m.react("✅").then(() => m.react("❌"));

        let yesFilter = (reaction, user) =>
          reaction.emoji.name == "✅" && user.id == message.author.id;
        let noFiler = (reaction, user) =>
          reaction.emoji.name == "❌" && user.id == message.author.id;

        let yes = m.createReactionCollector(yesFilter);
        let no = m.createReactionCollector(noFiler);

        yes.on("collect", async v => {
          m.delete();
          const startTime = Date.now();
          const statusMsg = await message.channel.send(`**جاري الإرسال... ⏳**`);
          
          const count = await sendBroadcastFast(message.guild.members, `${args}\n ${message.author}`, false);
          
          const endTime = Date.now();
          const timeTaken = ((endTime - startTime) / 1000).toFixed(2);
          
          statusMsg.edit(`**تم الإرسال بنجاح! ✅**\n**تم إرسال الرسالة إلى ${count} عضو**\n**الوقت المستغرق: ${timeTaken} ثانية** ⚡`);
        });

        no.on("collect", v => {
          m.delete();
          message.channel
            .send("**تم إلغاء البرودكاست ❌**")
            .then(msg => msg.delete(3000));
        });
      });
  }
});

client.on("message", async message => {
  var command = message.content.split(" ")[0];
  command = command.slice(prefix.length);
  if (!message.channel.guild) return;
  var args = message.content
    .split(" ")
    .slice(1)
    .join(" ");

  if (command == "ebc") {
    if (!message.member.hasPermission("ADMINISTRATOR")) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    if (!args) {
      return message.reply("**اكتب الرسالة التي تريد إرسالها**");
    }

    message.channel
      .send(
        `**هل تريد إرسال : \`${args}\` لجميع الأعضاء (Embed)؟**\n**عدد الأعضاء: ${message.guild.memberCount}**`
      )
      .then(m => {
        m.react("✅").then(() => m.react("❌"));

        let yesFilter = (reaction, user) =>
          reaction.emoji.name == "✅" && user.id == message.author.id;
        let noFiler = (reaction, user) =>
          reaction.emoji.name == "❌" && user.id == message.author.id;

        let yes = m.createReactionCollector(yesFilter);
        let no = m.createReactionCollector(noFiler);

        yes.on("collect", async v => {
          m.delete();
          const startTime = Date.now();
          const statusMsg = await message.channel.send(`**جاري الإرسال... ⏳**`);

          let bc = new Discord.RichEmbed()
            .setColor("#1a1818")
            .setThumbnail(message.author.avatarURL)
            .setTitle("**Broadcast**")
            .addField("__Server__", message.guild.name)
            .addField("__Sender__", message.author.username)
            .addField("__Message__", args);

          const count = await sendBroadcastFast(message.guild.members, bc, true);

          const endTime = Date.now();
          const timeTaken = ((endTime - startTime) / 1000).toFixed(2);

          statusMsg.edit(`**تم الإرسال بنجاح! ✅**\n**تم إرسال الرسالة إلى ${count} عضو**\n**الوقت المستغرق: ${timeTaken} ثانية** ⚡`);
        });

        no.on("collect", v => {
          m.delete();
          message.channel
            .send("**تم إلغاء البرودكاست ❌**")
            .then(msg => msg.delete(3000));
        });
      });
  }
  
  if (command == "online-bc") {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    if (!args) {
      return message.reply("**اكتب الرسالة التي تريد إرسالها**");
    }
    
    const onlineMembers = message.guild.members.filter(r => r.presence.status !== "offline");
    
    message.channel
      .send(
        `**هل تريد إرسال : \`${args}\` للأعضاء المتصلين؟**\n**عدد الأعضاء المتصلين: ${onlineMembers.size}**`
      )
      .then(m => {
        m.react("✅").then(() => m.react("❌"));

        let yesFilter = (reaction, user) =>
          reaction.emoji.name == "✅" && user.id == message.author.id;
        let noFiler = (reaction, user) =>
          reaction.emoji.name == "❌" && user.id == message.author.id;

        let yes = m.createReactionCollector(yesFilter);
        let no = m.createReactionCollector(noFiler);

        yes.on("collect", async v => {
          m.delete();
          const startTime = Date.now();
          const statusMsg = await message.channel.send(`**جاري الإرسال... ⏳**`);

          let bco = new Discord.RichEmbed()
            .setColor("#1a1818")
            .setThumbnail(message.author.avatarURL)
            .setTitle("Broadcast")
            .addField("__Server__", message.guild.name)
            .addField("__Sender__", message.author.username)
            .addField("__Message__", args);

          const count = await sendBroadcastFast(onlineMembers, bco, true);

          const endTime = Date.now();
          const timeTaken = ((endTime - startTime) / 1000).toFixed(2);

          statusMsg.edit(`**تم الإرسال بنجاح! ✅**\n**تم إرسال الرسالة إلى ${count} عضو متصل**\n**الوقت المستغرق: ${timeTaken} ثانية** ⚡`);
        });

        no.on("collect", v => {
          m.delete();
          message.channel
            .send("**تم إلغاء البرودكاست ❌**")
            .then(msg => msg.delete(3000));
        });
      });
  }
});

client.on('message', async message => {
  if (message.content.startsWith(prefix + "give source")) {
    if (!message.member.hasPermission('ADMINISTRATOR')) return message.channel.send('** لا تستطيع استخدام هذا الأمر**'), message.react("🚫")
    
    const mentionedUser = message.mentions.users.first();
    if (!mentionedUser) return message.reply('**يجب عليك منشن الشخص الذي تريد إرسال السورس له**');
    
    const fs = require('fs');
    const archiver = require('archiver');
    const path = require('path');
    
    const zipFileName = 'bot-source.zip';
    const output = fs.createWriteStream(zipFileName);
    const archive = archiver('zip', {
      zlib: { level: 9 }
    });
    
    output.on('close', async () => {
      try {
        const embed = new Discord.RichEmbed()
          .setTitle('📦 سورس البوت')
          .setColor('#00ff00')
          .setDescription(`
**مرحباً ${mentionedUser.username}! 👋**

**هذا هو سورس البوت الكامل 🎁**

**📋 نصائح مهمة:**
• لا تشارك التوكن مع أي شخص أبداً 🔒
• احفظ التوكن في ملف .env أو في Secrets 🔐
• قم بتحديث الباكجات بانتظام: \`npm update\` 📦
• استخدم Node.js v16 أو أحدث ⚡
• اقرأ ملف README.txt للمزيد من التفاصيل 📖

**✨ ميزات البوت:**
• برودكاست سريع جداً مع Promise.all ⚡
• إرسال بالباتش (50 عضو في المرة) 🚀
• عداد الوقت المستغرق ⏱️
• جميع الأوامر الأساسية 🎯

**حظ موفق في مشروعك! 🎉**
          `)
          .setFooter('تم إرساله من قبل ' + message.author.tag, message.author.avatarURL)
          .setTimestamp();
        
        await mentionedUser.send(embed);
        await mentionedUser.send({
          files: [{
            attachment: zipFileName,
            name: 'bot-source.zip'
          }]
        });
        
        fs.unlinkSync(zipFileName);
        
        message.channel.send(`**تم إرسال السورس بنجاح إلى ${mentionedUser.tag}! ✅**`);
      } catch (error) {
        console.log(error);
        message.channel.send('**حدث خطأ أثناء إرسال السورس. تأكد من أن المستخدم يقبل الرسائل الخاصة.**');
        if (fs.existsSync(zipFileName)) {
          fs.unlinkSync(zipFileName);
        }
      }
    });
    
    archive.on('error', (err) => {
      console.log(err);
      message.channel.send('**حدث خطأ أثناء إنشاء ملف الضغط**');
    });
    
    archive.pipe(output);
    
    const readmeContent = `
=================================
    سورس بوت Discord للبرودكاست
=================================

🎉 شكراً لاستخدامك هذا البوت!

📋 التثبيت:
1. قم بتثبيت Node.js v16 أو أحدث
2. افتح Terminal وقم بتشغيل: npm install
3. أضف التوكن الخاص بك في secrets (token)
4. أضف OWNER_ID الخاص بك في secrets لاستخدام أوامر الحماية
5. قم بتشغيل البوت: node index.js

⚙️ الأوامر المتاحة:
-help - عرض جميع الأوامر
-bc - برودكاست سريع لجميع الأعضاء
-ebc - برودكاست مضمن (Embed)
-online-bc - برودكاست للأعضاء المتصلين فقط
-رابط - رابط دعوة البوت
-لوكس - معلومات حسابك
-مستخدمين - عدد المستخدمين
-serverall - عدد السيرفرات
-avatar - صورتك الشخصية
-shuffleboard - ترتيب عشوائي للأعضاء
-ping - سرعة البوت
-give source @user - إرسال السورس لشخص (للأدمن)
-whitelist-add [ID] - إضافة سيرفر للقائمة المسموحة (للمطور فقط)
-whitelist-remove [ID] - إزالة سيرفر من القائمة (للمطور فقط)
-whitelist-list - عرض السيرفرات المسموحة (للمطور فقط)

🔒 نصائح أمنية مهمة:
⚠️ لا تشارك التوكن مع أي شخص أبداً!
⚠️ احفظ التوكن في متغير بيئة (Environment Variable)
⚠️ لا ترفع التوكن على GitHub أو أي موقع عام
⚠️ استخدم ملف .gitignore لحماية ملفات الإعدادات

🛡️ نظام الحماية (Whitelist):
• البوت يرفض الانضمام لأي سيرفر جديد غير مسموح
• السيرفرات الحالية تضاف تلقائياً للقائمة المسموحة
• يمكنك إضافة أو إزالة سيرفرات باستخدام أوامر whitelist
• فقط صاحب البوت (OWNER_ID) يمكنه إدارة القائمة

⚡ ميزات السرعة:
• البوت يستخدم Promise.all للإرسال السريع
• يرسل 50 رسالة في نفس الوقت (Batch Processing)
• يعرض الوقت المستغرق بعد كل عملية إرسال
• يتجاوز البوتات تلقائياً لتوفير الوقت

📦 المتطلبات:
• discord.js v11
• moment
• express
• archiver

🔧 التخصيص:
يمكنك تغيير البريفكس من "-" إلى أي رمز تريده
يمكنك تعديل حجم الباتش في دالة sendBroadcastFast

💡 المساعدة:
إذا واجهت أي مشكلة، تأكد من:
1. التوكن صحيح ومحدث
2. البوت لديه الصلاحيات المطلوبة
3. Node.js محدث لآخر إصدار
4. OWNER_ID مضاف بشكل صحيح

حظ موفق! 🎉
`;
    
    archive.append(readmeContent, { name: 'README.txt' });
    archive.file('index.js', { name: 'index.js' });
    archive.file('package.json', { name: 'package.json' });
    
    const envContent = `# ضع التوكن الخاص بك هنا
token=YOUR_DISCORD_BOT_TOKEN_HERE

# لا تشارك هذا الملف مع أي شخص!
`;
    archive.append(envContent, { name: '.env.example' });
    
    archive.finalize();
  }
});

client.login(process.env.token);
