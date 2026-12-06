import User from '../models/User';
import Task from '../models/Task';
import TaskProgress from '../models/TaskProgress';
import Notification from '../models/Notification';
import { requireArg, runCli } from './_cli';

const USAGE = 'npm run delete-user -- --email ad@example.com [--yes]';

runCli(USAGE, { email: { type: 'string' }, yes: { type: 'boolean' } }, async (values) => {
  const email = requireArg(values, 'email', USAGE).toLowerCase();
  const user = await User.findOne({ email });
  if (!user) throw new Error(`${email} ilə istifadəçi tapılmadı`);

  if (user.role === 'mentor') {
    const menteeCount = await User.countDocuments({
      role: 'mentee',
      mentorId: user._id,
      mentorLinkStatus: { $in: ['pending', 'approved'] },
    });
    if (menteeCount > 0) {
      throw new Error(
        `Bu mentorun ${menteeCount} mentisi var. Əvvəlcə onları köçürün: npm run transfer-mentees -- --from ${email} --to <yeni mentor>`
      );
    }
  }

  // Silinəcək məlumatlar: istifadəçinin yaratdığı və ona təyin olunmuş tapşırıqlar, qrup irəliləyişləri
  const tasks = await Task.find({
    $or: [{ creatorId: user._id }, { mentorId: user._id }, { assignedToId: user._id }],
  }).select('_id');
  const taskIds = tasks.map((t) => t._id);

  console.log(`\nİstifadəçi: ${user.fullName} (${user.email}), rol: ${user.role}`);
  console.log(`Silinəcək tapşırıqlar: ${taskIds.length}`);

  if (!values.yes) {
    console.log('\nBu əməliyyat geri qaytarıla bilməz. Təsdiqləmək üçün əmri --yes ilə təkrarlayın.\n');
    return;
  }

  await TaskProgress.deleteMany({ $or: [{ taskId: { $in: taskIds } }, { menteeId: user._id }] });
  await Notification.deleteMany({ $or: [{ userId: user._id }, { taskId: { $in: taskIds } }] });
  await Task.deleteMany({ _id: { $in: taskIds } });
  await user.deleteOne();

  console.log('İstifadəçi və ona aid məlumatlar silindi.\n');
});
