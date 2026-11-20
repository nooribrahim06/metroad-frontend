import python from 'simple-icons/icons/python.svg?url';
import postgresql from 'simple-icons/icons/postgresql.svg?url';
import javascript from 'simple-icons/icons/javascript.svg?url';
import docker from 'simple-icons/icons/docker.svg?url';
import react from 'simple-icons/icons/react.svg?url';
import typescript from 'simple-icons/icons/typescript.svg?url';
import kubernetes from 'simple-icons/icons/kubernetes.svg?url';
import git from 'simple-icons/icons/git.svg?url';
import linux from 'simple-icons/icons/linux.svg?url';
import html5 from 'simple-icons/icons/html5.svg?url';
import css3 from 'simple-icons/icons/css.svg?url';
import vuejs from 'simple-icons/icons/vuedotjs.svg?url';
import angular from 'simple-icons/icons/angular.svg?url';
import nextjs from 'simple-icons/icons/nextdotjs.svg?url';
import php from 'simple-icons/icons/php.svg?url';
import mysql from 'simple-icons/icons/mysql.svg?url';
import mongodb from 'simple-icons/icons/mongodb.svg?url';
import redis from 'simple-icons/icons/redis.svg?url';
import googlecloud from 'simple-icons/icons/googlecloud.svg?url';
import java from 'simple-icons/icons/openjdk.svg?url';
import cpp from 'simple-icons/icons/cplusplus.svg?url';
import golang from 'simple-icons/icons/go.svg?url';
import rust from 'simple-icons/icons/rust.svg?url';
import nodejs from 'simple-icons/icons/nodedotjs.svg?url';
import swift from 'simple-icons/icons/swift.svg?url';
import kotlin from 'simple-icons/icons/kotlin.svg?url';
import ruby from 'simple-icons/icons/ruby.svg?url';
import terraform from 'simple-icons/icons/terraform.svg?url';
import dotnet from 'simple-icons/icons/dotnet.svg?url';
import spring from 'simple-icons/icons/spring.svg?url';
import django from 'simple-icons/icons/django.svg?url';
import flask from 'simple-icons/icons/flask.svg?url';
import express from 'simple-icons/icons/express.svg?url';
import graphql from 'simple-icons/icons/graphql.svg?url';
import pandas from 'simple-icons/icons/pandas.svg?url';
import pytorch from 'simple-icons/icons/pytorch.svg?url';
import tensorflow from 'simple-icons/icons/tensorflow.svg?url';
import flutter from 'simple-icons/icons/flutter.svg?url';
import dart from 'simple-icons/icons/dart.svg?url';
import bash from 'simple-icons/icons/gnubash.svg?url';

const iconBySlug = {
  python, postgresql, javascript, docker, react, typescript,
  kubernetes, git, linux, html: html5, html5, css: css3, css3,
  vue: vuejs, vuejs, angular, nextjs, next: nextjs, php, mysql, mongodb, redis,
  googlecloud, java, cplusplus: cpp, cpp,
  go: golang, golang, rust, nodejs, node: nodejs, swift, kotlin,
  ruby, terraform, dotnet, '.net': dotnet, spring, django, flask, express,
  graphql, pandas, pytorch, tensorflow, flutter, dart, bash, shell: bash,
};

const aliases = {
  'c++': 'cplusplus', 'c#': 'csharp', '.net': 'dotnet', 'node.js': 'nodejs',
  'amazon web services': 'aws', 'google cloud platform': 'googlecloud',
  'vue.js': 'vue', 'next.js': 'nextjs', 'html5': 'html5', 'css3': 'css3',
  'go (programming language)': 'go', 'shell script': 'shell', 'bash/shell': 'bash',
};

export function normalizeTechnologySlug(slug, name = '') {
  const source = String(slug || '').trim().toLowerCase();
  const candidate = source || String(name).trim().toLowerCase();
  if (aliases[candidate]) return aliases[candidate];
  return candidate.replaceAll(/[^a-z0-9]+/g, '');
}

export function technologyIconUrl(slug, name = '') {
  return iconBySlug[normalizeTechnologySlug(slug, name)] ?? null;
}
