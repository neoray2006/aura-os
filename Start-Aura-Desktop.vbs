Set fso = CreateObject("Scripting.FileSystemObject")
rootDir = fso.GetParentFolderName(WScript.ScriptFullName)
Set shell = CreateObject("WScript.Shell")
shell.CurrentDirectory = rootDir
shell.Run """" & rootDir & "\node_modules\electron\dist\electron.exe"" """ & rootDir & """", 0, False
