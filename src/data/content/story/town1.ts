import { defineContent } from '../../types';
import { chat, once } from '../../storykit';
/** 幕一：枢纽对白。 */
const A = { act: 1 };
export default defineContent({
  dialogues: [
    // ── 无目 ──
    once('wumu_1a', 'wumu', A, ['坐。山上的事我听说了，不问。喝茶。', '#茶是滚的。他一直端在手里。', '>你是说书的？', '说书的无目。有目也看不见，不如叫得实在些。']),
    chat('wumu_1b', 'wumu', A, ['话说三百年前，天庭一夜崩塌。那夜无风无雨，三千六百盏天灯亮得齐整。', '>你怎么知道没有风？', '说书的，先得把天气编圆。']),
    chat('wumu_1c', 'wumu', A, ['天要黑了吧？劳驾，替我把灯点上。', '>火折子就在你手边。', '戒了。']),
    chat('wumu_1d', 'wumu', A, ['三千六百盏，还是三千六百零一盏，我总记不准。', '讲到这儿就该收赏钱了。']),
    once('wumu_1s', 'wumu', { act: 1, cls: 'sword', seen: 'wumu_1a' }, ['你走路左脚重。剑宗扫阶的弟子都这样，阶上有青苔。', '>你去过山上？', '送过东西。']),
    once('wumu_1t', 'wumu', { act: 1, cls: 'talisman', seen: 'wumu_1a' }, ['太乙门的。你师父欠我两回茶钱。', '……现在不欠了。']),
    once('wumu_1m', 'wumu', { act: 1, cls: 'monk', seen: 'wumu_1a' }, ['金刚寺的钟比更夫还准。听惯了，这几夜总睡过头。', '你在寺里管什么？', '>烧火。', '好差事。火比人好懂。']),
    // ── 欧冶残 ──
    once('ouye_1a', 'ouyecan', A, ['站远些！我右耳聋，左耳也不大好。要打什么，喊！', '>修兵器。', '修脾气？修不了。……哦，兵器。拿来。']),
    chat('ouye_1b', 'ouyecan', A, ['这条胳膊是铸剑时丢的。剑成了，胳膊没了，买主嫌剑重。']),
    chat('ouye_1c', 'ouyecan', A, ['天上掉的料子，硬，也邪。我打一锤，它应一声。', '打到一百锤，它应了一百零一声。', '那块我扔了。扔得挺远，早上又在炉边。']),
    chat('ouye_1d', 'ouyecan', A, ['镇上人说我吝啬。放屁。', '我只是记得每一两铁去了哪儿。']),
    once('ouye_1s', 'ouyecan', { act: 1, cls: 'sword', seen: 'ouye_1a' }, ['凌霄剑宗，三百一十柄剑，有一半经我手修过。', '往后清静了。', '#他把同一块铁又敲了十来下。铁早就凉了。']),
    once('ouye_1t', 'ouyecan', { act: 1, cls: 'talisman', seen: 'ouye_1a' }, ['符修？拿纸跟人打架，我一向佩服。省铁。']),
    once('ouye_1m', 'ouyecan', { act: 1, cls: 'monk', seen: 'ouye_1a' }, ['金刚寺的？你们拿脑门开碑，断了我多少凿子生意。']),
    // ── 白芷 ──
    once('bai_1a', 'baizhi', A, ['脉沉，指尖热。胸口那块东西，多久了？', '>记事起就有。', '别老按它。一日超过三次，来找我。']),
    chat('bai_1b', 'baizhi', A, ['这丹是甜的。我尝不出，别人告诉我的。', '>舌头怎么了？', '试药试坏的。第六十二味。']),
    chat('bai_1c', 'baizhi', A, ['上月有人求长生药，我给了他一副泻药。', '第二天他来道谢，说还是活着好。']),
    chat('bai_1d', 'baizhi', A, ['药柜最上头那格别开。', '>毒药？', '蜜饯。小满以为我不知道她拿。']),
    once('bai_1s', 'baizhi', { act: 1, cls: 'sword', seen: 'bai_1a' }, ['左肩比右肩低一寸。剑修多半不是死在剑下，是肩伤没好又去打。', '坐下。会疼。']),
    once('bai_1t', 'baizhi', { act: 1, cls: 'talisman', seen: 'bai_1a' }, ['你画符爱咬笔。舌头伸出来。', '……朱砂掺了红土。铅倒是真的。']),
    once('bai_1m', 'baizhi', { act: 1, cls: 'monk', seen: 'bai_1a' }, ['断过两根肋骨，没治。练金身的不是不痛，是不说。', '这里不是寺，可以说。', '>……有点疼。', '嗯。']),
    // ── 钱半仙 ──
    once('qian_1a', 'qianbanxian', A, ['贵客印堂发黑！', '别急，是灯暗，谁都黑。十块灵石，我给你算白了。']),
    chat('qian_1b', 'qianbanxian', A, ['为何叫半仙？从前是全仙，有半个押在赌坊，没赎回来。']),
    chat('qian_1c', 'qianbanxian', A, ['我给自己算过，今年冬至前一天死。', '所以小店不赊账，也不攒钱。人一有期限，买卖就爽利。']),
    chat('qian_1d', 'qianbanxian', A, ['箱子没开以前，里头都是仙器。', '开了，是手套。你说开它干什么呢。二十灵石。']),
    once('qian_1s', 'qianbanxian', { act: 1, cls: 'sword', seen: 'qian_1a' }, ['贵派开山的时候，请我爷爷算过，说道统万年。', '……算错了一点。这把给你便宜些。']),
    once('qian_1t', 'qianbanxian', { act: 1, cls: 'talisman', seen: 'qian_1a' }, ['同行啊！都是一张黄纸。', '你写几个字能打雷，我写几个字只能收钱。']),
    once('qian_1m', 'qianbanxian', { act: 1, cls: 'monk', seen: 'qian_1a' }, ['大师是来化缘的？本店小本生意，实在——', '>买东西。', '施主里面请。']),
    // ── 魏渡 ──
    once('wei_1a', 'weidu', A, ['渡口在这儿。河不在了。', '>没有河怎么渡？', '踩那块石头。你想着去处，它想着河。']),
    chat('wei_1b', 'weidu', A, ['船每月上一回桐油。', '>没有水，上油做什么？', '船不知道。']),
    chat('wei_1c', 'weidu', A, ['一船四十人。多一个，吃水就过线。']),
    chat('wei_1d', 'weidu', A, ['河是半夜走的。我早上起来打水，桶落在泥里。', '三十年了。桶还在那儿。']),
    once('wei_1s', 'weidu', { act: 1, cls: 'sword', seen: 'wei_1a' }, ['御剑的不坐船。从前你们打我头顶过，鞋底的泥掉进我锅里。', '>对不住。', '有咸味。凑合。']),
    once('wei_1t', 'weidu', { act: 1, cls: 'talisman', seen: 'wei_1a' }, ['你们的避水符，卖得比我船钱贵。', '沉得也比我船快。']),
    once('wei_1m', 'weidu', { act: 1, cls: 'monk', seen: 'wei_1a' }, ['和尚过河不给钱，给念经。', '念的那段我还会背。一直没人告诉我是超度用的。']),
    // ── 韩十七 ──
    once('han_1a', 'hanshiqi', { act: 1, questDone: 'm1_1' }, ['姓名，籍贯，死的还是活的。', '>活的。', '嘴说不算，按手印。……热的。行，登记了。']),
    chat('han_1b', 'hanshiqi', A, ['衙门十七个人，我排十七。', '>前面十六个呢？', '没销号，就算在编。']),
    chat('han_1c', 'hanshiqi', A, ['公文照旧往府里送。府城去年没了，驿站前年没了。', '规矩没废，就还得送。']),
    chat('han_1d', 'hanshiqi', A, ['昨天有人来自首，说他偷过一只鸡。二十年前。', '鸡主死了，他自己也死了。我让他先回去等。']),
    once('han_1s', 'hanshiqi', { act: 1, cls: 'sword', seen: 'han_1a' }, ['凌霄剑宗，三百一十口。灭门案须有苦主具状。', '你是苦主，签这儿。……字不错。']),
    once('han_1t', 'hanshiqi', { act: 1, cls: 'talisman', seen: 'han_1a' }, ['太乙门，二百零四口。现场有朱砂半斤，我替你收着。收条。', '#朱砂里掺了红土。']),
    once('han_1m', 'hanshiqi', { act: 1, cls: 'monk', seen: 'han_1a' }, ['金刚寺报上来九十六口，对得上。你不在册。', '……我给你补了一行。字丑，别嫌。']),
    // ── 小满 ──
    once('man_1a', 'xiaoman', { act: 1, questDone: 'm1_1' }, ['你的箱子我看着呢。没打开过。', '打开了一下。']),
    chat('man_1b', 'xiaoman', A, ['下雨我不出门，灶台边我也不去。阿娘说的。', '阿娘还说，要是她回来晚了，我就数到一百。', '我数了好多个一百。']),
    chat('man_1c', 'xiaoman', A, ['白芷姐姐给我量个子，量了三回。', '每回都说：下次再量。']),
    chat('man_1d', 'xiaoman', A, ['我夜里不睡，就数箱子里的东西。', '你有七件破烂。……八件。']),
    once('man_1s', 'xiaoman', { act: 1, cls: 'sword', seen: 'man_1a' }, ['你的剑能照人吗？我想看看我的后脑勺。', '阿娘说，那儿没画完。']),
    once('man_1t', 'xiaoman', { act: 1, cls: 'talisman', seen: 'man_1a' }, ['你身上有纸的味道。', '跟我阿娘一个味道。我能多站一会儿吗？']),
    once('man_1m', 'xiaoman', { act: 1, cls: 'monk', seen: 'man_1a' }, ['你怎么没有头发？', '我的是粘上去的。你要，我分你一点。']),
  ],
});
