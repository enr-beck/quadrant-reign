# Off-site copies of the backups

The game server keeps its backups on its own disk. This guide adds a daily, encrypted copy on a PC at home, so the game can be restored even if the server is lost.

How it works:

- The PC fetches the newest backup set per world and day over SSH ([`deploy/offsite-pull.mjs`](../deploy/offsite-pull.mjs)). The server never connects to the PC.
- The server encrypts each set with [age](https://github.com/FiloSottile/age) before it leaves the server ([`deploy/offsite-send.sh`](../deploy/offsite-send.sh)). It only has the public key and cannot decrypt the copies.
- The SSH key on the PC can do exactly two things: list the sets and fetch one encrypted. It opens no shell.
- Copies are kept for 14 days.

If the PC was off, the next run fetches the missed days, as long as the server still has them (48 hours). A longer break leaves a gap.

The privacy notice must mention these copies **before** the daily run is switched on: they contain accounts (password hashes), chat and reports, and stay longer than the backups on the server.

## 1. Create the keys (PC, once)

Needs Node 20 or newer, the repository, and the OpenSSH client that comes with Windows. In PowerShell:

```powershell
winget install --id FiloSottile.age     # then open a new window
mkdir $HOME\quadrant-offsite
cd $HOME\quadrant-offsite
age-keygen -o age-key.txt               # private key for decrypting
age-keygen -y -o age-key.pub age-key.txt
ssh-keygen -t ed25519 -N '""' -f ssh-key    # key for fetching only; no passphrase, because the task runs unattended
```

In PowerShell 7 write `-N ''` instead of `-N '""'`.

**Keep the private key `age-key.txt` in two places**, for example in the password manager and as a printout. Then delete the file from the PC: fetching does not need it. Without this key nobody can open the copies, and with it anybody can. It never belongs on the server, in the repository or next to the copies.

## 2. Prepare the server (once, as root)

```powershell
cd <repository>
scp deploy/setup-offsite.sh deploy/offsite-send.sh $HOME/quadrant-offsite/ssh-key.pub $HOME/quadrant-offsite/age-key.pub root@<server>:/root/
ssh root@<server> bash /root/setup-offsite.sh /root/ssh-key.pub /root/age-key.pub
```

The script installs `age`, creates the user `qr-offsite` and allows it this one command. It changes nothing about the game and needs no restart. Run it again to replace the keys or after a change to `offsite-send.sh`; deployments do not update it.

## 3. First run (PC)

```powershell
ssh -i $HOME\quadrant-offsite\ssh-key qr-offsite@<server> list
```

Confirm the server's host key. The answer is one line per backup set. Then fetch:

```powershell
node deploy/offsite-pull.mjs --host qr-offsite@<server> --key $HOME\quadrant-offsite\ssh-key --dir $HOME\quadrant-offsite\copies
```

Each world gets a folder with files such as `2026-12-23T04-00-00Z-tick1234.tar.age`. Do one restore rehearsal now (step 5, on the PC only), so you know that the stored key works.

## 4. Run it daily (PC)

```powershell
$repo = 'C:\path\to\quadrant-reign'
$base = "$HOME\quadrant-offsite"
$run = "node '$repo\deploy\offsite-pull.mjs' --host qr-offsite@<server> --key '$base\ssh-key' --dir '$base\copies' *>> '$base\log.txt'; exit `$LASTEXITCODE"
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -Command `"$run`""
$trigger = New-ScheduledTaskTrigger -Daily -At 19:00
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -AllowStartIfOnBatteries
Register-ScheduledTask -TaskName 'Quadrant Reign off-site backup' -Action $action -Trigger $trigger -Settings $settings
```

`-StartWhenAvailable` catches up a run that was missed because the PC was off. The task runs while you are signed in.

Look at it now and then: `Get-ScheduledTaskInfo 'Quadrant Reign off-site backup'` shows the last result (0 = fine), and `log.txt` names the reason for errors. The script also reports an error when the newest copy of a world is older than two days. Nothing sends a message by itself.

Copies older than 14 days are deleted at the start of each run, so not while the PC is off. `--keep-days` changes the number; the privacy notice must match.

On Linux or macOS the same command runs from cron.

## 5. Restore

Get `age-key.txt` from the password manager. Decrypt and unpack in an empty folder (write to files with `-o`, because Windows PowerShell damages binary data in pipes and with `>`):

```powershell
age -d -i age-key.txt -o set.tar 2026-12-23T04-00-00Z-tick1234.tar.age
tar -xf set.tar
```

This gives the folder `2026-12-23T04-00-00Z-tick1234`, a normal backup set. The rehearsal ends here if `game.json.gz` is in it; to go further, point `BACKUP_DIR`, `DATA_FILE` and the database paths of a local server at empty folders and use `npm run backup -- restore <name>`.

On the server:

1. For a new server, run `setup-server.sh` and deploy the release first (see [README](../README.md#game-server-on-a-vps-hetzner)). `/etc/quadrant-reign/env` is not part of the backups; its secrets have to be set again.
2. Copy the set and stop the world:

   ```sh
   scp set.tar root@<server>:/root/
   ssh root@<server>
   systemctl stop quadrant-reign          # other worlds: quadrant-reign@<id>
   ```

3. Unpack it into the world's backup folder and restore it:

   ```sh
   tar -xf /root/set.tar -C /var/lib/quadrant-reign/backups --no-same-owner      # other worlds: /var/lib/quadrant-reign/worlds/<id>/backups
   chown -R quadrant:quadrant /var/lib/quadrant-reign/backups/<name>
   sudo -u quadrant quadrant-reign-backup restore <name>                          # other worlds: --world <id> restore <name>
   systemctl start quadrant-reign
   rm /root/set.tar
   ```

4. Check `/health`, then delete the decrypted files on the PC (`set.tar`, the folder and `age-key.txt`).

Only the original world's sets contain the accounts, which all worlds share. To rebuild everything, stop all worlds, restore that one first, then the others, and start them all.

## Switch it off or replace a key

- Off: `Unregister-ScheduledTask 'Quadrant Reign off-site backup'` on the PC, and `userdel -r qr-offsite; rm /etc/sudoers.d/quadrant-reign-offsite` on the server. Delete the copies on the PC.
- PC lost: run step 1 for a new SSH key and step 2 again; the old SSH key stops working. The copies on the lost PC stay encrypted.
- New age key: run step 2 again. Keep the old private key until the last copy made for it is gone (14 days).

## Test

`bash deploy/test-offsite.sh` (needs `age`; runs in CI) rehearses the whole way with test data: a real server writes a backup, both scripts fetch it encrypted, the copy is decrypted and restored into an empty folder, and the server continues at the same tick with the same account. SSH and `sudo` are replaced by stand-ins.
